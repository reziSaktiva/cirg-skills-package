// Reading Cook It Real Good's public API, shared by the roundup commands. No login, never writes.
import { WP_URL } from '../services.mjs';
import { FRONT_URL, decode } from '../references/fetch.mjs';

const API = `${WP_URL}/wp-json/wp/v2`;

export const text = (html) => decode(String(html ?? '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

export const cardIds = (post) => [...(post.content?.rendered ?? '').matchAll(/wprm-recipe-container-(\d+)/g)].map((m) => Number(m[1]));

export function siteReader(fetchFn) {
  return async (path) => {
    let res;
    try {
      res = await fetchFn(`${API}/${path}`, { headers: { accept: 'application/json' } });
    } catch {
      throw new Error('Could not read the site: it did not answer. Try again in a minute.');
    }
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
