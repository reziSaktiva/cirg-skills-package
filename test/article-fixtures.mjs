// The faked site and work folder the tests of a recipe article's images share (cirg images preview and send).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../src/cli.mjs';

export const ENV = 'WP_USER=ed\nWP_APP_PASSWORD="ab cd  ef"\n';

export const paragraph = (html) => `<!-- wp:paragraph -->\n<p>${html}</p>\n<!-- /wp:paragraph -->`;
export const heading = (text) => `<!-- wp:heading -->\n<h2 class="wp-block-heading">${text}</h2>\n<!-- /wp:heading -->`;
export const spot = (what, alt, size = 'full') => paragraph(`<mark>[IMAGE: ${what}. ALT: ${alt}. SIZE: ${size}]</mark>`);
export const article = (over = {}) => [
  paragraph('<em>This rice salad is easy.</em>'),
  over.top ?? spot('the finished salad', 'rice salad'),
  paragraph(over.story ?? 'My family asks for it.'),
  heading('INGREDIENTS'),
  spot('all the ingredients', 'ingredients for rice salad'),
  heading('HOW TO MAKE RICE SALAD'),
  paragraph('Cook the rice.'),
  spot('rice in the pot', 'cooked rice', 'large'),
  '<!-- wp:block {"ref":12492} /-->',
  '<!-- wp:wp-recipe-maker/recipe {"id":24258} -->\n[wprm-recipe id="24258"]\n<!-- /wp:wp-recipe-maker/recipe -->',
].join('\n\n');
// What the_content makes of it: no block comments, the card and the reusable block rendered.
export const rendered = (raw) => raw
  .replace('<!-- wp:block {"ref":12492} /-->', '<p>Follow me on PINTEREST.</p>')
  .replace('[wprm-recipe id="24258"]', '<div id="wprm-recipe-container-24258" class="wprm-recipe-container"><h2>Rice Salad card</h2></div>')
  .replace(/<!--[\s\S]*?-->\n?/g, '');

export const thePost = (over = {}) => {
  const raw = over.raw ?? article();
  return { id: 777, status: 'draft', slug: 'rice-salad', title: { raw: 'Rice Salad', rendered: 'Rice Salad' }, featured_media: 0, content: { raw, rendered: rendered(raw) }, ...over, raw: undefined };
};

// `posts` is what the site holds; updates change them. `failUpload` names the file names the Media library refuses.
export function fakeSite({ posts = [thePost()], status, failUpload = [], cardPhoto = 0, refuseCard = false, onUpload, loseUpdate = 0, deletedMedia = [] } = {}) {
  const calls = [];
  const uploads = [];
  const card = { id: 24258, featured_media: cardPhoto };
  const json = (body, code = 200) => new Response(JSON.stringify(body), { status: code, headers: { 'content-type': 'application/json' } });
  const fetchImpl = async (url, opts = {}) => {
    const u = new URL(url);
    const method = opts.method ?? 'GET';
    calls.push({ method, url: String(url), headers: opts.headers, body: opts.body });
    if (u.pathname.startsWith('/wp-json/mcp/')) {
      const body = JSON.parse(opts.body);
      const reply = (result) => json({ jsonrpc: '2.0', id: body.id, result });
      if (body.method === 'initialize') return reply({});
      if (body.method === 'notifications/initialized') return new Response('', { status: 202 });
      if (body.method === 'tools/list') return reply({ tools: [{ name: 'cirg-create-recipe-draft' }] });
      return reply({ content: [{ type: 'text', text: JSON.stringify({ post_id: 777, recipe_id: 24258, status: 'draft', edit_url: 'https://wp.cookitrealgood.com/wp-admin/post.php?post=777&action=edit' }) }] });
    }
    if (status) return json({ message: 'no' }, status);
    const route = u.pathname.replace('/wp-json/wp/v2/', '');
    if (method === 'GET' && route === 'posts') {
      const wanted = u.searchParams.get('status').split(',');
      return json(posts.filter((p) => p.slug === u.searchParams.get('slug') && wanted.includes(p.status)));
    }
    const one = /^posts\/(\d+)$/.exec(route);
    if (method === 'GET' && one) {
      const p = posts.find((x) => x.id === Number(one[1]));
      return p ? json(p) : json({ code: 'rest_post_invalid_id', message: 'Invalid post ID.' }, 404);
    }
    if (method === 'POST' && route === 'media') {
      const name = /filename="([^"]+)"/.exec(opts.headers['Content-Disposition'])[1];
      if (failUpload.includes(name)) return json({ message: 'Sorry, the upload failed.' }, 500);
      const id = 9000 + uploads.length;
      const up = `https://wp.cookitrealgood.com/wp-content/uploads/${name}`;
      uploads.push({ id, name, alt: u.searchParams.get('alt_text'), type: opts.headers['Content-Type'], bytes: opts.body });
      onUpload?.(posts);
      return json({ id, source_url: up, media_details: { sizes: { large: { source_url: up.replace('.jpg', '-1024x683.jpg') } } } }, 201);
    }
    if (method === 'POST' && one) {
      const p = posts.find((x) => x.id === Number(one[1]));
      const sent = JSON.parse(opts.body);
      if (sent.content !== undefined) p.content = { raw: sent.content, rendered: rendered(sent.content) };
      if (sent.featured_media !== undefined) p.featured_media = sent.featured_media;
      if (loseUpdate-- > 0) throw new TypeError('fetch failed'); // applied, but the answer never arrives
      return json(p);
    }
    if (route === 'wprm_recipe/24258') {
      if (method === 'POST') {
        if (refuseCard) return json({ message: 'Sorry, you are not allowed to do that.' }, 403);
        card.featured_media = JSON.parse(opts.body).featured_media;
      }
      return json(card);
    }
    const media = /^media\/(\d+)$/.exec(route);
    if (method === 'GET' && media && deletedMedia.includes(Number(media[1]))) return json({ message: 'Invalid post ID.' }, 404);
    if (method === 'GET' && media) return json({ id: Number(media[1]), source_url: 'https://wp.cookitrealgood.com/wp-content/uploads/own.jpg' });
    return json({ message: `unexpected ${method} ${route}` }, 404);
  };
  return { fetchImpl, calls, uploads, posts, card, writes: () => calls.filter((c) => c.method !== 'GET') };
}

export const write = (cwd, file, text = 'JPEGBYTES') => {
  fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
  fs.writeFileSync(path.join(cwd, file), text);
};
export const image = (cwd, role, v = 1) => write(cwd, `output/rice-salad/images/${role}/v-${v}/${role}.jpg`);
export const read = (cwd, file) => fs.readFileSync(path.join(cwd, file), 'utf8');
export const readJson = (cwd, file) => JSON.parse(read(cwd, file));
export const RECORD = 'projects/rice-salad/draft/wordpress.json';
export const PLAN = 'projects/rice-salad/draft/placement.json';
export const PAGE = 'output/rice-salad/article/preview.html';

// A work folder with a login, a draft file and, unless told otherwise, the three images and the record of post 777.
export function workFolder({ env = ENV, record = true, images = ['featured', 'ingredient', 'instagram-post'] } = {}) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));
  if (env) write(cwd, '.env', env);
  write(cwd, 'projects/rice-salad/draft/draft.json', JSON.stringify({ title: 'Rice Salad', slug: 'rice-salad', seo: { focus_keyphrase: 'rice salad' } }));
  if (record) write(cwd, RECORD, JSON.stringify({ postId: 777, places: {} }));
  for (const role of images) image(cwd, role);
  return cwd;
}

export async function cirg(cwd, site, argv) {
  const real = { cwd: process.cwd(), log: console.log, fetch: globalThis.fetch, env: {} };
  for (const k of ['WP_USER', 'WP_APP_PASSWORD']) { real.env[k] = process.env[k]; delete process.env[k]; }
  let text = '';
  process.chdir(cwd);
  console.log = (s) => { text += s; };
  globalThis.fetch = site.fetchImpl;
  try {
    const code = await run(argv);
    return { code, ...JSON.parse(text) };
  } finally {
    process.chdir(real.cwd); console.log = real.log; globalThis.fetch = real.fetch;
    for (const [k, v] of Object.entries(real.env)) if (v !== undefined) process.env[k] = v;
  }
}
export const preview = (cwd, site, ...flags) => cirg(cwd, site, ['images', 'preview', 'rice-salad', ...flags]);
