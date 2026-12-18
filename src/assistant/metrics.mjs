// The metric rules every assistant answer shares (ADR 0032): what each network reports, the metric the 100 rule tests, the
// interaction rate and the data notes. insights and match both use these, so a number is judged the same way everywhere.
export const MIN_VIEWS = 100;
export const TOO_FEW = 'too few views to judge';
export const NO_RULE = 'no rate: the 100 rule has no views metric for this network, so it is not judged';
const DAY = 86400000;
/** Buffer stops refreshing a post about this many days after it is sent. */
export const REFRESH_DAYS = 30;

/**
 * Per network: the metrics it reports, the metrics the 100 rule tests (the first one with a number above 0 is used), the metrics
 * Buffer is known to leave out and show as 0 (they trigger the zero-metric data note), and the rankings (name, metric) in order.
 */
const NETWORKS = {
  instagram: { metrics: ['views', 'reach', 'saves', 'shares', 'follows'], judge: ['reach'], leavesOut: ['saves', 'shares', 'follows'], rank: [['byViews', 'views'], ['byReach', 'reach']] },
  facebook: { metrics: ['impressions', 'reach', 'clicks'], judge: ['impressions'], leavesOut: ['reach'], rank: [['byImpressions', 'impressions'], ['byClicks', 'clicks']] },
  pinterest: { metrics: ['impressions', 'pinClicks', 'saves'], judge: ['impressions'], leavesOut: ['saves'], rank: [['byImpressions', 'impressions'], ['byPinClicks', 'pinClicks']] },
  tiktok: { metrics: ['views', 'reach', 'watchTime'], judge: ['reach', 'views'], leavesOut: ['reach', 'watchTime'], rank: [['byViews', 'views'], ['byWatchTime', 'watchTime']] },
};
const INTERACTIONS = ['reactions', 'likes', 'comments', 'shares', 'saves', 'clicks', 'pinClicks'];
export const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
export const round = (n) => Math.round(n * 100) / 100;

export const spec = (service) => NETWORKS[service] ?? { metrics: [], judge: [], leavesOut: [], rank: [] };
/** The metrics with every one the network reports present (a missing one is 0) and any extra number kept. */
export function normalise(service, metrics = {}) {
  const o = {};
  for (const k of spec(service).metrics) o[k] = num(metrics[k]);
  for (const [k, v] of Object.entries(metrics ?? {})) if (typeof v === 'number' && !(k in o)) o[k] = v;
  return o;
}
/** Whether the 100 rule can be applied to this network at all. */
export const hasRule = (service) => spec(service).judge.length > 0;
/** The views the 100 rule tests: the first judged metric with a number above 0 (0 when there is none or no rule). */
const views = (service, m) => spec(service).judge.map((k) => num(m?.[k])).find((v) => v > 0) ?? 0;
export const judged = (service, m) => hasRule(service) && views(service, m) >= MIN_VIEWS;
export const rateOf = (service, m) => round((INTERACTIONS.reduce((s, k) => s + num(m?.[k]), 0) / views(service, m)) * 100);
/** The words to show when a record is not judged: too few views, or no rule for the network. Null when it is judged. */
export const whyNotJudged = (service, m) => (judged(service, m) ? null : hasRule(service) ? TOO_FEW : NO_RULE);

const leftOut = (service, m) => spec(service).leavesOut.some((k) => !(typeof m?.[k] === 'number') || m[k] === 0);
const sentTime = (p) => Date.parse(p.sentAt ?? p.dueAt ?? '');

/**
 * The data notes that apply to an answer, none when no limit applies. `visibleOnly` is true for answers that total posts
 * (channel totals), where posts Buffer cannot see are missing from the count.
 */
export function dataNotes(channels, posts, now, { visibleOnly = false } = {}) {
  const notes = [];
  if ([...channels, ...posts].some((x) => x.service === 'tiktok')) notes.push({ kind: 'tiktok', text: 'TikTok numbers look unreliable: a video can show a reaction and no views. Treat them as rough.' });
  if (posts.some((p) => { const t = sentTime(p); return Number.isFinite(t) && now - t > REFRESH_DAYS * DAY; })) {
    notes.push({ kind: 'old-posts', text: 'Buffer stops refreshing a post about 30 days after it is sent (20 days on X, 90 on YouTube), so older numbers are fixed.' });
  }
  if ([...channels.map((c) => [c.service, c.current]), ...posts.map((p) => [p.service, p.metrics])].some(([s, m]) => leftOut(s, m))) {
    notes.push({ kind: 'zero-metric', text: 'A metric a network leaves out shows as 0, so a 0 may mean "not reported".' });
  }
  if (visibleOnly) notes.push({ kind: 'visible-only', text: 'Only posts Buffer can see are counted.' });
  return notes;
}
