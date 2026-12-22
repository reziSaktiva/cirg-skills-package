// What the site already has for a roundup theme: published recipes (with the WP Recipe Maker recipe ID a List item needs) and
// roundups on the same words. Public API only, no login, never writes.
import { WP_URL } from '../services.mjs';
import { FRONT_URL, front, decode } from '../references/fetch.mjs';

const API = `${WP_URL}/wp-json/wp/v2`;
const PER_SEARCH = 25;
const POST_FIELDS = 'id,title,link,date';

export const text = (html) => decode(String(html ?? '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

// A roundup embeds a WP Recipe Maker List; older ones only have the numbered title ("11 Crispy Fritters Recipe").
const isRoundup = (p) => /wprm-list-\d+/.test(p.content?.rendered ?? '') || /\b\d+\b.*\brecipes?\b/i.test(text(p.title.rendered));

export const cardIds = (post) => [...(post.content?.rendered ?? '').matchAll(/wprm-recipe-container-(\d+)/g)].map((m) => Number(m[1]));

export function siteReader(fetchFn) {
  return async (path) => {
    const res = await fetchFn(`${API}/${path}`, { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`Could not read the site: the site answered ${res.status}. Try again in a minute.`);
    return res.json();
  };
}

const bareHost = (url) => new URL(url).host.replace(/^www\./, '');
export const OTHER_SITE = 'another site\'s link: not looked up';

// The post slug of a CIRG link, or why it is not looked up.
export function slugOf(link) {
  let url;
  try { url = new URL(link); } catch { return { why: 'not a link' }; }
  if (![FRONT_URL, WP_URL].some((site) => bareHost(site) === bareHost(url))) return { why: OTHER_SITE };
  return { slug: url.pathname.split('/').filter(Boolean).pop() ?? '' };
}

export async function findForRoundup(queries, { fetchFn = fetch } = {}) {
  const get = siteReader(fetchFn);
  const records = new Map(); // recipe ID -> the recipe record, in the order found
  const roundups = new Map();
  const notFound = [];
  const addRecords = async (ids) => {
    const wanted = [...new Set(ids)].filter((id) => !records.has(id));
    for (let i = 0; i < wanted.length; i += 100) {
      for (const r of await get(`wprm_recipe?include=${wanted.slice(i, i + 100).join(',')}&per_page=100`)) records.set(r.id, r);
    }
  };

  for (const query of queries) {
    if (/^https?:\/\//i.test(query)) {
      const { slug, why } = slugOf(query);
      if (why) {
        notFound.push({ query, why });
        continue;
      }
      const [post] = await get(`posts?slug=${encodeURIComponent(slug)}&_fields=${POST_FIELDS},content`);
      if (!post) notFound.push({ query, why: 'no published post has that link' });
      else if (!cardIds(post).length) notFound.push({ query, why: 'that post has no recipe card' });
      else await addRecords(cardIds(post));
      continue;
    }
    const q = encodeURIComponent(query);
    const [found, posts] = await Promise.all([
      get(`wprm_recipe?search=${q}&per_page=${PER_SEARCH}`),
      get(`posts?search=${q}&per_page=${PER_SEARCH}&_fields=${POST_FIELDS},content`),
    ]);
    for (const r of found) records.set(r.id, r);
    for (const p of posts.filter(isRoundup)) {
      roundups.set(p.id, { title: text(p.title.rendered), link: front(p.link), date: String(p.date ?? '').slice(0, 10) });
    }
    // The recipe search only reads recipe names; a post that mentions the word may hold a fitting recipe too.
    const mentioned = posts.filter((p) => !isRoundup(p)).flatMap(cardIds);
    await addRecords(mentioned);
    if (!found.length && !mentioned.length) notFound.push({ query, why: 'no published recipe matches' });
  }

  // A recipe record can outlive its post or sit in a draft: only recipes whose post is published are offered.
  const parents = [...new Set([...records.values()].map((r) => Number(r.recipe.parent_post_id)).filter(Boolean))];
  const links = new Map();
  for (let i = 0; i < parents.length; i += 100) {
    for (const p of await get(`posts?include=${parents.slice(i, i + 100).join(',')}&per_page=100&_fields=${POST_FIELDS}`)) links.set(p.id, front(p.link));
  }
  const recipes = [...records.values()]
    .filter((r) => links.has(Number(r.recipe.parent_post_id)))
    .map((r) => ({ recipeId: r.id, name: decode(r.recipe.name), link: links.get(Number(r.recipe.parent_post_id)), summary: text(r.recipe.summary).slice(0, 300) }));

  return { recipes, roundups: [...roundups.values()], notFound };
}
