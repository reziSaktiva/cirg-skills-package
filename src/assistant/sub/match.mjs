// cirg assistant match <recipe> --found=<file> [--link=<url>]
// How a recipe or its article did across networks (ADR 0032). Matches Buffer posts to the recipe without guessing: exactly where a
// post record (output/<recipe>/<videos|images>/<output>/v-N/buffer.json) holds the Buffer post ID; otherwise by the article's link in
// the post text; anything else is "unmatched" (never matched by a similar title). Then shows one block per network with that network's
// own metrics, the 100-reach rule and the data notes of `insights`. Writes nothing. Never calls Buffer.
// Found file: the insights shape (see insights.mjs); only "posts" is read: [ { id, service, status, dueAt|sentAt, text, metrics } ].
// --link=<url> names the article address directly (an article with no recipe folder); the recipe is then optional.
import fs from 'node:fs';
import path from 'node:path';
import { articleSlug, findLiveArticle } from '../../posts/live-article.mjs';
import { readRecord } from '../../posts/record.mjs';
import { out } from '../../posts/print.mjs';
import { readJsonFile } from '../../json.mjs';
import { hasLink } from '../link.mjs';
import { INSIGHTS_FOUND, TOO_FEW, spec, normalise, judged, rateOf, dataNotes, num } from './insights.mjs';

const dirs = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : []);

/** Every post the recipe's records hold: Map<postId, { output, version, target }>. */
function recordedPosts(cwd, recipe) {
  const map = new Map();
  if (!recipe) return map;
  const root = path.join(cwd, 'output', recipe);
  for (const kind of ['videos', 'images']) {
    for (const output of dirs(path.join(root, kind))) {
      for (const v of dirs(path.join(root, kind, output))) {
        const n = /^v-(\d+)$/.exec(v);
        if (!n) continue;
        for (const rec of readRecord(path.join(root, kind, output, v)).posts) {
          if (rec?.postId !== undefined) map.set(String(rec.postId), { output, version: Number(n[1]), target: rec.target ?? null });
        }
      }
    }
  }
  return map;
}

/** Sums the metrics every post in the list reports as a number; a metric any post leaves out is not totalled. */
function totalsOf(posts) {
  const t = {};
  if (!posts.length) return t;
  for (const k of Object.keys(posts[0].reported)) {
    if (posts.every((p) => typeof p.reported[k] === 'number')) t[k] = posts.reduce((s, p) => s + p.reported[k], 0);
  }
  return t;
}

const view = (p) => {
  const metrics = normalise(p.service, p.metrics);
  const ok = judged(p.service, metrics);
  const row = { id: p.id, service: p.service, status: p.status ?? null, when: p.sentAt ?? p.dueAt ?? null, by: p.by, metrics, judged: ok, rate: ok ? rateOf(p.service, metrics) : null };
  if (p.record) Object.assign(row, p.record);
  if (!ok) row.tooFewViews = TOO_FEW;
  row.reported = Object.fromEntries(Object.entries(p.metrics ?? {}).filter(([, v]) => typeof v === 'number'));
  return row;
};

export default async function match({ args, flags = {}, cwd, now = new Date(), fetchFn = fetch }) {
  const recipe = args[0];
  const usage = 'Usage: cirg assistant match <recipe> --found=<file> [--link=<article url>]';
  if (!recipe && typeof flags.link !== 'string') throw new Error(usage);
  if (flags.found === undefined || typeof flags.found !== 'string') {
    throw new Error(`--found needs the path of the found file, written as --found=${INSIGHTS_FOUND} (put -- before the flags: npm run cirg:assistant -- match <recipe> --found=<file>). Read the posts with your Buffer tools, with their metrics, and save them there first.`);
  }
  const file = path.resolve(cwd, flags.found);
  if (!fs.existsSync(file)) throw new Error(`The found file ${flags.found} does not exist. Read Buffer with your Buffer tools and save the posts there first.`);
  let found;
  try { found = readJsonFile(file); } catch { throw new Error(`The found file ${flags.found} is not valid JSON.`); }
  if (!Array.isArray(found?.posts)) throw new Error(`The found file ${flags.found} has no "posts" list. Save the posts you read from Buffer, with their metrics, as "posts".`);

  let article;
  if (typeof flags.link === 'string') article = { url: flags.link };
  else {
    const live = await findLiveArticle({ slug: articleSlug(cwd, recipe), fetchFn });
    article = live.url ? { url: live.url } : live.error ? { url: null, note: `Could not check whether the article is live (${live.error}), so there is no link to match by.` } : { url: null, note: 'The article is not live (no link to match by); only posts with a record are matched.' };
  }

  const records = recordedPosts(cwd, recipe);
  const matched = []; const unmatched = [];
  for (const p of found.posts.filter((x) => x && x.service)) {
    const rec = records.get(String(p.id));
    if (rec) matched.push(view({ ...p, by: 'record', record: rec }));
    else if (article.url && hasLink(p.text, article.url)) matched.push(view({ ...p, by: 'link' }));
    else unmatched.push({ id: p.id, service: p.service, status: p.status ?? null, when: p.sentAt ?? p.dueAt ?? null });
  }

  const services = [...new Set(matched.map((m) => m.service))].sort();
  const networks = services.map((service) => {
    const posts = matched.filter((m) => m.service === service);
    const totals = totalsOf(posts);
    const ok = spec(service).judge !== null && num(totals[spec(service).judge]) >= 100;
    const row = { service, posts: posts.map(({ reported, ...r }) => r), totals, judged: ok };
    if (!ok) row.note = TOO_FEW;
    return row;
  });
  const totals = totalsOf(matched);
  const raw = found.posts.filter((x) => x && x.service && matched.some((m) => m.id === x.id));
  const notes = dataNotes([], raw, now.getTime());
  for (const m of matched) delete m.reported;

  const name = recipe ?? article.url;
  const summary = matched.length
    ? `${matched.length} post${matched.length === 1 ? '' : 's'} matched to ${name} (${matched.filter((m) => m.by === 'record').length} by post record, ${matched.filter((m) => m.by === 'link').length} by the article's link); ${unmatched.length} unmatched.`
    : `No posts matched ${name}; ${unmatched.length} post${unmatched.length === 1 ? '' : 's'} unmatched.`;
  out({ step: 'match', recipe: recipe ?? null, summary, article, matched, unmatched, networks, totals, dataNotes: notes });
  return 0;
}
