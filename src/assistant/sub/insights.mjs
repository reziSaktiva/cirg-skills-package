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
import { out } from '../../posts/print.mjs';
import { readFound } from '../found.mjs';
import { MIN_VIEWS, TOO_FEW, NO_RULE, num, spec, normalise, judged, hasRule, whyNotJudged, rateOf, dataNotes, round } from '../metrics.mjs';
import { projectPath, unix } from '../../paths.mjs';

const DAY = 86400000;

/** Where the agent saves what it read from Buffer for an insights question (the scratch area, ADR 0032). */
export const INSIGHTS_FOUND = unix(projectPath('insights', 'insights-found.json'));

function channelRow(c) {
  const service = c.service;
  const current = normalise(service, c.current);
  const prior = normalise(service, c.prior);
  const ok = judged(service, current);
  const row = { id: c.id ?? null, name: c.name ?? null, service, current, prior, judged: ok };
  if (!ok) return { ...row, rate: null, change: null, ...(hasRule(service) ? { tooFewViews: TOO_FEW } : { note: NO_RULE }) };
  const change = {};
  if (judged(service, prior)) for (const k of Object.keys(current)) change[k] = prior[k] > 0 ? round(((current[k] - prior[k]) / prior[k]) * 100) : null;
  return { ...row, rate: rateOf(service, current), change: judged(service, prior) ? change : null };
}

const postRow = (p) => ({ id: p.id, service: p.service, status: p.status ?? null, when: p.sentAt ?? p.dueAt ?? null, metrics: normalise(p.service, p.metrics) });

function networkRow(service, posts) {
  const rows = posts.map(postRow);
  const ok = rows.filter((r) => judged(service, r.metrics));
  const tooFewViews = hasRule(service) ? rows.filter((r) => !judged(service, r.metrics)) : [];
  const top = (metric) => [...ok].sort((a, b) => b.metrics[metric] - a.metrics[metric] || String(a.id).localeCompare(String(b.id))).slice(0, 3)
    .map((r) => ({ ...r, rate: rateOf(service, r.metrics) }));
  const first = spec(service).rank[0]?.[1];
  const worst = ok.length >= 2 && first ? [...ok].sort((a, b) => a.metrics[first] - b.metrics[first] || String(a.id).localeCompare(String(b.id)))[0] : null;
  const row = { service, posts: rows.length, best: ok.length ? Object.fromEntries(spec(service).rank.map(([name, metric]) => [name, top(metric)])) : null, worst: worst ? { ...worst, rate: rateOf(service, worst.metrics) } : null, tooFewViews };
  if (!ok.length) row.note = whyNotJudged(service, {});
  return row;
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
  const found = readFound(cwd, flags.found, {
    hint: 'Read Buffer with your Buffer tools and save what you read there first.', lists: ['channels', 'posts'],
    listHint: 'Save the totals per channel as "channels" and the posts with their metrics as "posts".',
  });
  const days = (r) => (r?.from && r?.to ? Math.round((Date.parse(r.to) - Date.parse(r.from)) / DAY) : NaN);
  if (Number.isFinite(days(found.period)) && Number.isFinite(days(found.prior)) && days(found.period) !== days(found.prior)) {
    throw new Error(`The prior period (${found.prior.from} to ${found.prior.to}) is not the same length as the period (${found.period.from} to ${found.period.to}). Use a prior period of the same length, ending the day before the period starts.`);
  }

  const rawChannels = (found.channels ?? []).filter((c) => c && c.service);
  const rawPosts = (found.posts ?? []).filter((p) => p && p.service);
  const channels = rawChannels.map(channelRow);
  const services = [...new Set(rawPosts.map((p) => p.service))].sort();
  const networks = services.map((s) => networkRow(s, rawPosts.filter((p) => p.service === s)));
  const notes = dataNotes(rawChannels, rawPosts, now.getTime(), { visibleOnly: rawChannels.length > 0 });

  const parts = [`${channels.length} channel${channels.length === 1 ? '' : 's'} and ${rawPosts.length} post${rawPosts.length === 1 ? '' : 's'} read from Buffer.`];
  const few = channels.filter((c) => !c.judged && hasRule(c.service)).map((c) => c.service);
  if (few.length) parts.push(`Too few views to judge on ${few.join(', ')} (under ${MIN_VIEWS}): raw counts only.`);
  const noRule = channels.filter((c) => !hasRule(c.service)).map((c) => c.service);
  if (noRule.length) parts.push(`No rate for ${noRule.join(', ')}: the 100 rule has no views metric for ${noRule.length === 1 ? 'it' : 'them'}.`);
  out({
    step: 'insights', summary: parts.join(' '),
    period: { from: found.period?.from ?? null, to: found.period?.to ?? null, timezone: found.timezone ?? null, prior: found.prior ?? null },
    totals: totalsOf(channels), channels, networks, dataNotes: notes,
  });
  return 0;
}
