// cirg assistant insights --found=<file>
// How the posts did, worked out from a found file the agent saved after reading Buffer (ADR 0032): totals per channel against the
// prior period, the best posts per network by the network's own metrics, the "too few views to judge" rule (under 100 reach or
// impressions: raw counts, no rate, no best-or-worst call) and the data notes that apply. Writes nothing: no file, no log row.
// Never calls Buffer.
//
// Found file (projects/insights/insights-found.json, overwritten each question):
//   { "timezone": "<Buffer account time zone>", "period": { "from", "to" }, "prior": { "from", "to" },
//     "channels": [ { "id", "name", "service", "current": { <metrics> }, "prior": { <metrics> } } ],
//     "posts":    [ { "id", "service", "status", "dueAt" or "sentAt", "text", "metrics": { <metrics> } } ] }
// "posts" keeps the progress found-file shape and adds "metrics". Metrics are numbers named views, reach, impressions, clicks,
// pinClicks, watchTime, saves, shares, follows, reactions, likes, comments, postCount. A metric a network leaves out may be missing.
import fs from 'node:fs';
import path from 'node:path';
import { out } from '../../posts/print.mjs';
import { readJsonFile } from '../../json.mjs';
import { projectPath, unix } from '../../paths.mjs';

/** Where the agent saves what it read from Buffer for an insights question (the scratch area, ADR 0032). */
export const INSIGHTS_FOUND = unix(projectPath('insights', 'insights-found.json'));

export const MIN_VIEWS = 100;
export const TOO_FEW = 'too few views to judge';
const DAY = 86400000;

/** Per network: the metrics it reports, the one the 100 rule tests, and the rankings (name, metric) in order. */
const NETWORKS = {
  instagram: { metrics: ['views', 'reach', 'saves', 'shares', 'follows'], judge: 'reach', rank: [['byViews', 'views'], ['byReach', 'reach']] },
  facebook: { metrics: ['impressions', 'reach', 'clicks'], judge: 'impressions', rank: [['byImpressions', 'impressions'], ['byClicks', 'clicks']] },
  pinterest: { metrics: ['impressions', 'pinClicks', 'saves'], judge: 'impressions', rank: [['byImpressions', 'impressions'], ['byPinClicks', 'pinClicks']] },
  tiktok: { metrics: ['views', 'reach', 'watchTime'], judge: 'reach', rank: [['byViews', 'views'], ['byWatchTime', 'watchTime']] },
};
const INTERACTIONS = ['reactions', 'likes', 'comments', 'shares', 'saves', 'clicks', 'pinClicks'];
export const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const round = (n) => Math.round(n * 100) / 100;

export const spec = (service) => NETWORKS[service] ?? { metrics: [], judge: null, rank: [] };
/** The metrics with every one the network reports present (a missing one is 0) and any extra number kept. */
export function normalise(service, metrics = {}) {
  const o = {};
  for (const k of spec(service).metrics) o[k] = num(metrics[k]);
  for (const [k, v] of Object.entries(metrics ?? {})) if (typeof v === 'number' && !(k in o)) o[k] = v;
  return o;
}
const views = (service, m) => (spec(service).judge ? num(m[spec(service).judge]) : 0);
export const judged = (service, m) => spec(service).judge !== null && views(service, m) >= MIN_VIEWS;
export const rateOf = (service, m) => round((INTERACTIONS.reduce((s, k) => s + num(m[k]), 0) / views(service, m)) * 100);

function channelRow(c) {
  const service = c.service;
  const current = normalise(service, c.current);
  const prior = normalise(service, c.prior);
  const ok = judged(service, current);
  const row = { id: c.id ?? null, name: c.name ?? null, service, current, prior, judged: ok };
  if (!ok) return { ...row, rate: null, change: null, tooFewViews: TOO_FEW };
  const change = {};
  if (judged(service, prior)) for (const k of Object.keys(current)) change[k] = prior[k] > 0 ? round(((current[k] - prior[k]) / prior[k]) * 100) : null;
  return { ...row, rate: rateOf(service, current), change: judged(service, prior) ? change : null };
}

const postRow = (p) => ({ id: p.id, service: p.service, status: p.status ?? null, when: p.sentAt ?? p.dueAt ?? null, metrics: normalise(p.service, p.metrics) });

function networkRow(service, posts) {
  const rows = posts.map(postRow);
  const ok = rows.filter((r) => judged(service, r.metrics));
  const tooFewViews = rows.filter((r) => !judged(service, r.metrics));
  const top = (metric) => [...ok].sort((a, b) => b.metrics[metric] - a.metrics[metric] || String(a.id).localeCompare(String(b.id))).slice(0, 3)
    .map((r) => ({ ...r, rate: rateOf(service, r.metrics) }));
  const first = spec(service).rank[0]?.[1];
  const worst = ok.length >= 2 && first ? [...ok].sort((a, b) => a.metrics[first] - b.metrics[first] || String(a.id).localeCompare(String(b.id)))[0] : null;
  const row = { service, posts: rows.length, best: ok.length ? Object.fromEntries(spec(service).rank.map(([name, metric]) => [name, top(metric)])) : null, worst: worst ? { ...worst, rate: rateOf(service, worst.metrics) } : null, tooFewViews };
  if (!ok.length) row.note = TOO_FEW;
  return row;
}

export function dataNotes(channels, posts, now) {
  const notes = [];
  const tiktok = [...channels, ...posts].some((x) => x.service === 'tiktok');
  if (tiktok) notes.push({ kind: 'tiktok', text: 'TikTok numbers look unreliable: a video can show a reaction and no views. Treat them as rough.' });
  if (posts.some((p) => { const t = Date.parse(p.sentAt ?? ''); return Number.isFinite(t) && now - t > 30 * DAY; })) {
    notes.push({ kind: 'old-posts', text: 'Buffer stops refreshing a post about 30 days after it is sent (20 days on X, 90 on YouTube), so older numbers are fixed.' });
  }
  const missing = (service, m) => spec(service).metrics.some((k) => !(typeof m?.[k] === 'number') || m[k] === 0);
  if ([...channels.map((c) => [c.service, c.current]), ...posts.map((p) => [p.service, p.metrics])].some(([s, m]) => missing(s, m))) {
    notes.push({ kind: 'zero-metric', text: 'A metric a network leaves out shows as 0, so a 0 may mean "not reported".' });
  }
  if (channels.length || posts.length) notes.push({ kind: 'visible-only', text: 'Only posts Buffer can see are counted.' });
  return notes;
}

function totalsOf(channels) {
  const t = {};
  for (const c of channels) for (const [k, v] of Object.entries(c.current)) t[k] = (t[k] ?? 0) + v;
  const postCount = channels.reduce((s, c) => s + num(c.current.postCount), 0);
  return { ...t, postCount };
}

export default async function insights({ flags = {}, cwd, now = new Date() }) {
  if (flags.found === undefined || typeof flags.found !== 'string') {
    throw new Error(`--found needs the path of the found file, written as --found=${INSIGHTS_FOUND} (put -- before the flags: npm run cirg:assistant -- insights --found=<file>). Read Buffer with your Buffer tools and save the channels and posts there first.`);
  }
  const file = path.resolve(cwd, flags.found);
  if (!fs.existsSync(file)) throw new Error(`The found file ${flags.found} does not exist. Read Buffer with your Buffer tools and save what you read there first.`);
  let found;
  try { found = readJsonFile(file); } catch { throw new Error(`The found file ${flags.found} is not valid JSON.`); }
  if (!Array.isArray(found?.channels) && !Array.isArray(found?.posts)) throw new Error(`The found file ${flags.found} has no "channels" or "posts" list. Save the totals per channel as "channels" and the posts with their metrics as "posts".`);

  const rawChannels = (found.channels ?? []).filter((c) => c && c.service);
  const rawPosts = (found.posts ?? []).filter((p) => p && p.service);
  const channels = rawChannels.map(channelRow);
  const services = [...new Set(rawPosts.map((p) => p.service))].sort();
  const networks = services.map((s) => networkRow(s, rawPosts.filter((p) => p.service === s)));
  const notes = dataNotes(rawChannels, rawPosts, now.getTime());

  const parts = [`${channels.length} channel${channels.length === 1 ? '' : 's'} and ${rawPosts.length} post${rawPosts.length === 1 ? '' : 's'} read from Buffer.`];
  const few = channels.filter((c) => !c.judged).map((c) => c.service);
  if (few.length) parts.push(`Too few views to judge on ${few.join(', ')} (under ${MIN_VIEWS}): raw counts only.`);
  out({
    step: 'insights', summary: parts.join(' '),
    period: { from: found.period?.from ?? null, to: found.period?.to ?? null, timezone: found.timezone ?? null, prior: found.prior ?? null },
    totals: totalsOf(channels), channels, networks, dataNotes: notes,
  });
  return 0;
}
