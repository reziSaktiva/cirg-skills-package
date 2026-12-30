import fs from 'node:fs';
import path from 'node:path';

import { WP_URL } from '../services.mjs';

export const DEFAULT_BASE = WP_URL;
export const FRONT_URL = 'https://www.cookitrealgood.com';

// The older posts that show the house voice (cirg-copywriting, ADR 0039): chosen by the owner, so not the newest ones.
export const VOICE_POSTS = ['apple-cinnamon-oatmeal', 'bang-bang-sauce', 'bacon-and-egg-pie', 'how-to-cook-corned-beef', 'vegetarian-mexican-pizza'];

// The API reports backend links; readers and the validator use the public site.
export const front = (link) => FRONT_URL + new URL(link).pathname;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };

export function decode(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

export function htmlToMarkdown(html) {
  let s = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|figure|svg)[\s\S]*?<\/\1>/gi, '')
    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, t) => `\n\n${'#'.repeat(+n)} ${t}\n\n`)
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1')
    .replace(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|ul|ol|div|blockquote)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');
  return decode(s).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

async function getJson(url, fetchFn) {
  const res = await fetchFn(url, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return { json: await res.json(), headers: res.headers };
}

export async function fetchReferences({ cwd, base = DEFAULT_BASE, count = 10, fetchFn = fetch, now = new Date() }) {
  const api = `${base.replace(/\/$/, '')}/wp-json/wp/v2`;

  const posts = [];
  for (let page = 1; ; page++) {
    let r;
    try {
      r = await getJson(`${api}/posts?per_page=100&page=${page}&status=publish&_fields=slug,title,link,categories`, fetchFn);
    } catch (e) {
      if (page === 1) throw e;
      break; // past the last page
    }
    posts.push(...r.json);
    if (r.json.length < 100) break;
  }
  const cats = new Map((await getJson(`${api}/categories?per_page=100&_fields=id,name`, fetchFn)).json.map((c) => [c.id, decode(c.name)]));
  const catId = (name) => [...cats].find(([, n]) => n === name)?.[0];
  const recipesId = catId('Recipes');
  const roundupsId = catId('Recipe Roundups');

  // Recipe posts and roundups are fetched apart: the newest posts of any kind can be nearly all roundups (ADR 0039).
  const full = async (query) => (await getJson(`${api}/posts?${query}&status=publish&_fields=slug,title,link,date,content,categories,yoast_head_json.description`, fetchFn)).json;
  const newest = 'orderby=date&order=desc';
  const roundupCount = Math.floor(count * 0.4);
  const latest = recipesId && roundupsId && roundupCount
    ? (await Promise.all([
      full(`categories=${recipesId}&categories_exclude=${roundupsId}&per_page=${count - roundupCount}&${newest}`),
      full(`categories=${roundupsId}&per_page=${roundupCount}&${newest}`),
    ])).flat()
    : await full(`per_page=${count}&${newest}`);
  const voice = await full(`slug=${VOICE_POSTS.join(',')}&per_page=${VOICE_POSTS.length}`);

  const tags = [];
  for (let page = 1; ; page++) {
    let r;
    try {
      r = await getJson(`${api}/tags?per_page=100&page=${page}&_fields=name,count`, fetchFn);
    } catch (e) {
      if (page === 1) throw e;
      break;
    }
    tags.push(...r.json);
    if (r.json.length < 100) break;
  }

  for (const [folder, list] of [['articles', latest], ['voice', voice]]) {
    const dir = path.join(cwd, 'reference', folder);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    for (const p of list) {
      const description = p.yoast_head_json?.description;
      const head = [`URL: ${front(p.link)}`, `Published: ${p.date}`, ...(description ? [`Description: ${decode(description)}`] : [])].join('\n');
      fs.writeFileSync(path.join(dir, `${p.slug}.md`), `# ${decode(p.title.rendered)}\n\n${head}\n\n${htmlToMarkdown(p.content.rendered)}\n`);
    }
  }

  const lines = [
    '# Internal link index',
    '',
    `Published posts, generated ${now.toISOString().slice(0, 10)} from the WordPress API. ${posts.length} posts. Pick internal links only from this list.`,
    '',
    ...posts
      .map((p) => ({ title: decode(p.title.rendered), link: front(p.link), labels: p.categories.map((c) => cats.get(c)).filter(Boolean).sort() }))
      .sort((a, b) => a.title.toLowerCase().localeCompare(b.title.toLowerCase()))
      .map((p) => `- ${p.link} ${p.title} [${p.labels.join(', ')}]`),
    '',
  ];
  fs.writeFileSync(path.join(cwd, 'reference', 'links.md'), lines.join('\n'));

  const tagLines = [
    '# Tags that exist on the site',
    '',
    `Generated ${now.toISOString().slice(0, 10)} from the WordPress API. ${tags.length} tags, most used first. Use tags only from this list, spelled exactly; the site rejects any other.`,
    '',
    ...tags
      .map((t) => ({ name: decode(t.name), count: t.count ?? 0 }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .map((t) => `- ${t.name} (${t.count})`),
    '',
  ];
  fs.writeFileSync(path.join(cwd, 'reference', 'tags.md'), tagLines.join('\n'));
  return { articles: latest.length, voice: voice.length, links: posts.length, tags: tags.length };
}
