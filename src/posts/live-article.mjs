// The recipe's live article on the site, found by its slug through the site's public API (no sign-in). A Pinterest pin links
// to it, so the pin waits until the article is published.
//   GET <site>/wp-json/wp/v2/posts?slug=<slug>&status=publish&_fields=link   -> [] when it is not live
import fs from 'node:fs';
import path from 'node:path';
import { WP_URL } from '../services.mjs';
import { draftFile } from '../paths.mjs';

const FRONT_URL = 'https://www.cookitrealgood.com'; // readers use the public site; the API reports the backend's link

/** The article's slug: the one in the recipe's draft, else the recipe's folder name. */
export function articleSlug(cwd, recipe) {
  try {
    const slug = JSON.parse(fs.readFileSync(path.join(cwd, draftFile(recipe)), 'utf8').replace(/^﻿/, '')).slug;
    if (typeof slug === 'string' && slug.trim()) return slug.trim();
  } catch { /* no draft: the folder name is the keyword slug */ }
  return recipe;
}

/**
 * -> { url } the public link when the article is published, { live: false } when it is not,
 *    { error: 'plain reason' } when the site could not be asked (never taken as "live").
 * `fetchFn` is injectable so tests never reach the site.
 */
export async function findLiveArticle({ slug, fetchFn = fetch, base = WP_URL }) {
  const url = `${base}/wp-json/wp/v2/posts?slug=${encodeURIComponent(slug)}&status=publish&_fields=link,slug`;
  try {
    const res = await fetchFn(url, { headers: { accept: 'application/json' } });
    if (!res.ok) return { error: `the site answered ${res.status}` };
    const found = (await res.json()).find((p) => p?.slug === undefined || p.slug === slug);
    return found?.link ? { url: FRONT_URL + new URL(found.link).pathname } : { live: false };
  } catch (e) { return { error: e.message }; }
}
