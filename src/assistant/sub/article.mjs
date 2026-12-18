// cirg assistant article find <words...> | seo <slug> | low   (ADR 0032)
// Finds an article among the site's posts and reads its SEO state. Public API first (title, date, categories, link, the public
// Yoast title and meta description); the editor's own login only for the Yoast read abilities (keyphrase and scores).
// Read-only: the only abilities ever called are the two Yoast reads below. Never writes.
import { loadEnv } from '../../env.mjs';
import { createWp, WpError } from '../../wp/client.mjs';
import { WP_URL } from '../../services.mjs';
import { out } from '../../posts/print.mjs';

const USAGE = 'Usage: cirg assistant article find <topic words> | seo <slug> | low';
const POST_FIELDS = 'id,slug,date,modified,title,link,categories,yoast_head_json';

async function getJson(fetchFn, url) {
  const res = await fetchFn(url, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`the site answered ${res.status}`);
  return res.json();
}

async function categoryNames(fetchFn) {
  const cats = await getJson(fetchFn, `${WP_URL}/wp-json/wp/v2/categories?per_page=100&_fields=id,name`);
  return new Map(cats.map((c) => [c.id, c.name]));
}

const plain = (s) => String(s ?? '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#8217;/g, '’').trim();

function publicFields(p, cats) {
  return { title: plain(p.title?.rendered), date: String(p.date ?? '').slice(0, 10), categories: (p.categories ?? []).map((id) => cats.get(id)).filter(Boolean), link: p.link, slug: p.slug };
}

async function find({ words, fetchFn }) {
  if (!words.length) throw new Error(USAGE);
  const q = encodeURIComponent(words.join(' '));
  const [posts, cats] = await Promise.all([
    getJson(fetchFn, `${WP_URL}/wp-json/wp/v2/posts?search=${q}&per_page=10&_fields=${POST_FIELDS}`),
    categoryNames(fetchFn),
  ]);
  const articles = posts.map((p) => publicFields(p, cats));
  out({ step: 'article-find', query: words.join(' '), summary: articles.length ? `Found ${articles.length} article${articles.length === 1 ? '' : 's'} for "${words.join(' ')}".` : `No article found for "${words.join(' ')}".`, articles });
  return 0;
}

// The only two WordPress abilities this command may call, both reads. There is no write path in this file.
const YOAST_SEO = 'yoast-seo/get-post-seo-data';
const YOAST_SCORES = 'yoast-seo/get-post-scores';

/** The editor's saved login as a WordPress MCP client, or null when none is saved (the agent never reads .env; the CLI does). */
function wpClient({ wp, cwd }) {
  if (wp) return wp;
  const env = loadEnv(cwd);
  return env.WP_USER && env.WP_APP_PASSWORD ? createWp({ url: WP_URL, user: env.WP_USER, password: env.WP_APP_PASSWORD }) : null;
}

const singular = (w) => w.toLowerCase().replace(/ies$/, 'y').replace(/s$/, '');

/** The numbers in a text with the quantity each one counts: the word after it ("7 recipes", "20 minutes"). A leading number in a title also counts the title's last word ("7 Quick Dinner Recipes"). */
function quantities(text, { title = false } = {}) {
  const s = String(text ?? '');
  const last = title ? singular(s.split(/\s+[|–—-]\s+/)[0].trim().split(/\s+/).pop().replace(/[^A-Za-z]/g, '')) : null;
  return [...s.matchAll(/(\d+)\s+([A-Za-z]+)/g)].flatMap((m) => {
    const units = [singular(m[2])];
    if (last && m.index === 0) units.push(last);
    return [{ n: m[1], units }];
  });
}

/** Numbers in the title that disagree with a number counting the same thing in the description ("7 recipes" against "8 recipes"). Different quantities ("5 Ingredient Pasta", "ready in 20 minutes") are not compared. */
export function numberDifferences(title, description) {
  const d = quantities(description);
  const out = [];
  for (const t of quantities(title, { title: true })) {
    const same = d.filter((x) => x.units.some((u) => t.units.includes(u)));
    if (same.length && !same.some((x) => x.n === t.n)) out.push(`"${t.n}" in the title, but ${same.map((x) => `"${x.n}"`).join(', ')} in the description`);
  }
  return out;
}

/** Whether a comparison was possible: both texts exist and both carry a number. */
const comparable = (title, description) => /\d/.test(title ?? '') && /\d/.test(description ?? '');

const scoreList = (r) => (Array.isArray(r) ? r : r?.posts ?? []);

async function readYoast(wp, id) {
  const data = await wp.callAbility(YOAST_SEO, { post_id: id });
  const scores = {};
  const row = scoreList(await wp.callAbility(YOAST_SCORES, {})).find((x) => x.post_id === id);
  if (row) Object.assign(scores, { seo: row.seo_score, readability: row.readability_score, inclusiveLanguage: row.inclusive_language_score });
  return { focusKeyphrase: data.focus_keyphrase ?? null, seoTitle: data.seo_title ?? null, metaDescription: data.meta_description ?? null, scores: Object.keys(scores).length ? scores : null };
}

async function seo({ slug, fetchFn, wp, cwd }) {
  if (!slug) throw new Error(USAGE);
  const [posts, cats] = await Promise.all([
    getJson(fetchFn, `${WP_URL}/wp-json/wp/v2/posts?slug=${encodeURIComponent(slug)}&per_page=1&_fields=${POST_FIELDS}`),
    categoryNames(fetchFn),
  ]);
  const post = posts[0];
  if (!post) throw new Error(`No published article with the slug ${slug}. Find it first: cirg assistant article find <topic words>.`);
  const pub = { seoTitle: post.yoast_head_json?.title ?? null, metaDescription: post.yoast_head_json?.description ?? null };
  let state;
  const client = wpClient({ wp, cwd });
  if (!client) {
    state = { read: false, ...pub, note: 'I could not read the focus keyphrase and the scores: no WordPress login is saved. Say "connect wp" to save one. The title and meta description are the public ones.' };
  } else {
    try {
      state = { read: true, ...(await readYoast(client, post.id)) };
      state.seoTitle ??= pub.seoTitle; state.metaDescription ??= pub.metaDescription;
    } catch (e) {
      if (!(e instanceof WpError)) throw e;
      state = { read: false, ...pub, note: `I could not read the focus keyphrase and the scores (${e.message}). The title and meta description are the public ones.` };
    }
  }
  const title = plain(post.title?.rendered) || state.seoTitle;
  const differences = numberDifferences(title, state.metaDescription);
  const checked = comparable(title, state.metaDescription);
  const numbers = { checked, agree: checked ? !differences.length : null, differences };
  const summary = differences.length ? `Numbers disagree: ${differences.join('; ')}.` : state.read ? 'SEO state read.' : state.note;
  out({ step: 'article-seo', summary, article: publicFields(post, cats), seo: state, numbers });
  return 0;
}

/** A numeric score under this is low (Yoast's own scale is 0-100, good from 70). */
const LOW_SCORE_BELOW = 70;
const GOOD_SCORES = new Set(['good', 'green']);
const NOT_APPLICABLE = 'na';
const isLow = (v) => (typeof v === 'number' ? v < LOW_SCORE_BELOW : typeof v === 'string' && v !== '' && !GOOD_SCORES.has(v.toLowerCase()) && v.toLowerCase() !== NOT_APPLICABLE);

async function low({ fetchFn, wp, cwd }) {
  const [posts, cats] = await Promise.all([
    getJson(fetchFn, `${WP_URL}/wp-json/wp/v2/posts?orderby=modified&order=desc&per_page=10&_fields=${POST_FIELDS}`),
    categoryNames(fetchFn),
  ]);
  const client = wpClient({ wp, cwd });
  const unread = (why) => { out({ step: 'article-low', summary: `I could not read the scores (${why}).`, read: false, note: `I could not read the scores (${why}). Scores need the editor's WordPress login with Yoast read access.`, low: [] }); return 0; };
  if (!client) return unread('no WordPress login is saved; say "connect wp" to save one');
  let rows;
  try { rows = scoreList(await client.callAbility(YOAST_SCORES, {})); } catch (e) { if (!(e instanceof WpError)) throw e; return unread(e.message); }
  // A post with no row in the scores list was not read: it is neither low nor fine.
  const notRead = posts.filter((p) => !rows.some((x) => x.post_id === p.id)).map((p) => publicFields(p, cats));
  const lowPosts = posts.flatMap((p) => {
    const row = rows.find((x) => x.post_id === p.id);
    const kinds = row ? [['seo', row.seo_score], ['readability', row.readability_score], ['inclusiveLanguage', row.inclusive_language_score]].filter(([, v]) => isLow(v)) : [];
    return kinds.length ? [{ ...publicFields(p, cats), low: kinds.map(([k]) => k), scores: { seo: row.seo_score, readability: row.readability_score, inclusiveLanguage: row.inclusive_language_score } }] : [];
  });
  const checked = posts.length - notRead.length;
  const said = lowPosts.length ? `${lowPosts.length} of the ${checked} articles read score low` : `None of the ${checked} articles read score low`;
  const summary = notRead.length ? `${said}; ${notRead.length} of the ${posts.length} most recently changed articles were not read (no scores for them).` : lowPosts.length ? `${lowPosts.length} of the ${posts.length} most recently changed articles score low.` : `None of the ${posts.length} most recently changed articles score low.`;
  out({ step: 'article-low', summary, read: true, checked, low: lowPosts, notRead });
  return 0;
}

export default async function article({ args, cwd, fetchFn = fetch, wp }) {
  const [mode, ...rest] = args;
  if (mode === 'find') return find({ words: rest, fetchFn });
  if (mode === 'low') return low({ fetchFn, wp, cwd });
  if (mode === 'seo') return seo({ slug: rest[0], fetchFn, wp, cwd });
  throw new Error(USAGE);
}
