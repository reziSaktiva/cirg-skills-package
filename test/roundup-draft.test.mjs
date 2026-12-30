// `cirg roundup create-draft`: the approved roundup.json becomes a draft List and a draft post (ADR 0035). The site is faked
// at fetch; its answers follow what the live site and the WP Recipe Maker source do.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../src/cli.mjs';

const S = 'https://www.cookitrealgood.com';
const API = 'https://wp.cookitrealgood.com/wp-json/wp/v2';
const example = () => JSON.parse(fs.readFileSync(new URL('../skills/cirg-create-roundup-draft/references/roundup-article.md', import.meta.url), 'utf8').match(/```json\r?\n([\s\S]*?)\r?\n```/)[1]);
const external = (over = {}) => ({ source: 'external', name: 'Salmon Bites', link: 'https://example.com/bites/', credit: 'Example & Co', summary: 'Small bites. Great for <5 guests.'.replace('<5', 'five'), ...over });

// The fake site. `over` changes one answer: { slugTaken, terms, keep(items), postFails, uploadFails, yoastFails }.
function fakeSite(over = {}) {
  const calls = [];
  let items = [];
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const terms = over.terms ?? { categories: { Recipes: 3, 'Recipe Roundups': 40, Dinner: 7 }, tags: { salmon: 12 } };
  const fetchImpl = async (url, opts = {}) => {
    const u = new URL(url);
    const method = opts.method ?? 'GET';
    const call = { method, url: String(url), headers: opts.headers, body: opts.body };
    calls.push(call);
    if (u.pathname.startsWith('/wp-json/mcp/')) {
      const body = JSON.parse(opts.body);
      call.rpc = body;
      const reply = (result) => json({ jsonrpc: '2.0', id: body.id, result });
      if (body.method === 'initialize') return reply({});
      if (body.method === 'notifications/initialized') return new Response('', { status: 202 });
      if (body.method === 'tools/list') return reply({ tools: [{ name: 'yoast-seo-update-post-seo-data', inputSchema: { properties: { post_id: {}, meta_description: {} } } }] });
      return reply(over.yoastFails ? { isError: true, content: [{ type: 'text', text: 'nope' }] } : { content: [{ type: 'text', text: '{"success":true}' }] });
    }
    const route = u.pathname.replace('/wp-json/wp/v2/', '');
    if (method === 'GET' && route === 'posts') {
      if (u.searchParams.get('status')) return json(over.slugTaken ? [{ id: 5, status: 'draft', title: { rendered: 'Old' } }] : []);
      const id = { 'salmon-air-fryer-recipe': 18038, 'miso-salmon-recipe': 17478 }[u.searchParams.get('slug')];
      return json(id ? [{ content: { rendered: `<div id="wprm-recipe-container-${id}"></div>` } }] : []);
    }
    if (method === 'GET' && (route === 'categories' || route === 'tags')) {
      const q = u.searchParams.get('search').toLowerCase();
      return json(Object.entries(terms[route]).filter(([n]) => n.toLowerCase().includes(q)).map(([name, id]) => ({ id, name: name.replace('&', '&amp;') })));
    }
    if (method === 'POST' && route === 'media') {
      if (over.uploadFails) return json({ message: 'Sorry, you are not allowed to upload media.' }, 403);
      return json({ id: 900, source_url: 'https://wp.cookitrealgood.com/wp-content/uploads/bites.jpg' }, 201);
    }
    if (method === 'POST' && route === 'wprm_list') {
      if (over.listFails) return json({ message: 'Database is busy.' }, 500);
      const sent = JSON.parse(opts.body);
      items = (over.keep ?? ((x) => x))(sent.list.items);
      return json({ id: 501, status: sent.status, list: { items } }, 201);
    }
    if (method === 'GET' && route === 'wprm_list/501') return json({ id: 501, status: 'draft', list: { items } });
    if (method === 'POST' && route === 'posts') {
      if (over.postFails) return json({ message: 'Database is busy.' }, 500);
      const sent = JSON.parse(opts.body);
      return json({ id: 777, status: sent.status, slug: sent.slug }, 201);
    }
    return json({ message: `unexpected ${method} ${route}` }, 404);
  };
  return { fetchImpl, calls, writes: () => calls.filter((c) => c.method === 'POST' && !c.rpc), sent: (route) => JSON.parse(calls.find((c) => c.method === 'POST' && c.url === `${API}/${route}`).body) };
}

// A third entry changes every number the article gives.
function sayThree(article) {
  article.title = '3 Easy Salmon Recipes';
  article.content = article.content.replace('These 2 easy', 'These 3 easy').replace('2 EASY SALMON', '3 EASY SALMON');
}

async function createDraft(article, { site = fakeSite(), env = 'WP_USER=ed\nWP_APP_PASSWORD="ab cd  ef"\n', files = [] } = {}) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));
  fs.mkdirSync(path.join(cwd, 'reference'));
  fs.writeFileSync(path.join(cwd, 'reference', 'links.md'), ['salmon-air-fryer-recipe', 'miso-salmon-recipe', 'simple-fish-seafood-recipes'].map((s) => `- ${S}/${s}/ ${s} [Recipes]`).join('\n'));
  if (env) fs.writeFileSync(path.join(cwd, '.env'), env);
  for (const f of files) {
    fs.mkdirSync(path.dirname(path.join(cwd, f)), { recursive: true });
    fs.writeFileSync(path.join(cwd, f), 'JPEGBYTES');
  }
  fs.writeFileSync(path.join(cwd, 'roundup.json'), JSON.stringify(article));
  const real = { cwd: process.cwd(), log: console.log, fetch: globalThis.fetch, env: {} };
  for (const k of ['WP_USER', 'WP_APP_PASSWORD']) { real.env[k] = process.env[k]; delete process.env[k]; }
  let text = '';
  process.chdir(cwd);
  console.log = (s) => { text += s; };
  globalThis.fetch = site.fetchImpl;
  try {
    const code = await run(['roundup', 'create-draft', 'roundup.json']);
    return { code, site, ...JSON.parse(text) };
  } finally {
    process.chdir(real.cwd); console.log = real.log; globalThis.fetch = real.fetch;
    for (const [k, v] of Object.entries(real.env)) if (v !== undefined) process.env[k] = v;
  }
}

test('create-draft: a draft List with every entry, then a draft post that embeds it', async () => {
  const article = example();
  sayThree(article);
  article.items.push(external());
  const r = await createDraft(article);
  assert.equal(r.code, 0);
  assert.equal(r.status, 'draft');
  assert.equal(r.postId, 777);
  assert.equal(r.listId, 501);
  assert.equal(r.editUrl, 'https://wp.cookitrealgood.com/wp-admin/post.php?post=777&action=edit');

  const list = r.site.sent('wprm_list');
  assert.equal(list.status, 'draft');
  assert.equal(list.title, '3 Easy Salmon Recipes');
  assert.equal(list.list.name, '3 Easy Salmon Recipes');
  assert.deepEqual(list.list.items.map((i) => [i.uid, i.type, i.data.type, i.data.id, i.data.image]), [[0, 'roundup', 'internal', 18038, 0], [1, 'roundup', 'internal', 17478, 0], [2, 'roundup', 'external', 0, 0]]);
  // every data key is sent: the plugin reads them all, and drops an item with no recipe ID or link
  for (const i of list.list.items) assert.deepEqual(Object.keys(i.data).sort(), ['button', 'credit', 'id', 'image', 'image_url', 'link', 'name', 'newtab', 'nofollow', 'summary', 'type']);
  assert.equal(list.list.items[0].data.link, '');
  assert.equal(list.list.items[0].data.image_url, '');
  assert.equal(list.list.items[2].data.link, 'https://example.com/bites/');
  assert.equal(list.list.items[2].data.credit, 'Example & Co');
  assert.equal(list.list.items[2].data.summary, '<p>Small bites. Great for five guests.</p>');

  const post = r.site.sent('posts');
  assert.equal(post.status, 'draft');
  assert.equal(post.title, '3 Easy Salmon Recipes');
  assert.equal(post.slug, 'easy-salmon-recipes');
  assert.deepEqual(post.categories, [3, 40, 7]);
  assert.deepEqual(post.tags, []);
  assert.match(post.content, /<!-- wp:wp-recipe-maker\/list \{"id":501\} -->\n\[wprm-list id="501"\]\n<!-- \/wp:wp-recipe-maker\/list -->/);
  assert.doesNotMatch(post.content, /\[\[RECIPE_LIST\]\]/);

  // only new things are written, all with the editor's own sign-in, only to the site
  assert.deepEqual(r.site.writes().map((c) => c.url), [`${API}/wprm_list`, `${API}/posts`]);
  for (const c of r.site.calls) {
    assert.ok(c.url.startsWith('https://wp.cookitrealgood.com/'), c.url);
    // the recipe ID check reads the public API without the sign-in
    if (!c.url.includes('_fields=content')) assert.equal(c.headers.Authorization, 'Basic ' + Buffer.from('ed:ab cd ef').toString('base64'));
  }
  const yoast = r.site.calls.find((c) => c.rpc?.method === 'tools/call');
  assert.deepEqual(yoast.rpc.params.arguments, { post_id: 777, meta_description: article.seo.meta_description });
  assert.match(r.warnings.join('\n'), /focus keyphrase[\s\S]*easy salmon recipes/i);
});

test('create-draft: a slug a post already has, in any state, stops before anything is written', async () => {
  const site = fakeSite({ slugTaken: true });
  await assert.rejects(() => createDraft(example(), { site }), /slug "easy-salmon-recipes" is already used/);
  assert.deepEqual(site.writes(), []);
  const asked = new URL(site.calls.find((c) => c.url.includes('status=')).url);
  assert.equal(asked.searchParams.get('slug'), 'easy-salmon-recipes');
  assert.equal(asked.searchParams.get('status'), 'publish,future,draft,pending,private');
});

test('create-draft: a category or tag the site does not have stops before anything is written', async () => {
  const site = fakeSite({ terms: { categories: { Recipes: 3, 'Recipe Roundups': 40, 'Dinner Party': 8 }, tags: {} } });
  await assert.rejects(() => createDraft(example(), { site }), /category "Dinner"/);
  assert.deepEqual(site.writes(), []);
});

test('create-draft: an article that fails validation, or no WordPress sign-in, sends nothing', async () => {
  const bad = await createDraft({ ...example(), title: '' });
  assert.equal(bad.code, 1);
  assert.match(bad.errors.join('\n'), /title is required/);
  assert.deepEqual(bad.site.writes(), []);
  const site = fakeSite();
  await assert.rejects(() => createDraft(example(), { site, env: '' }), /WP_USER, WP_APP_PASSWORD[\s\S]*connect wp/);
  assert.ok(site.calls.every((c) => c.method === 'GET' && !c.headers.Authorization));
});

test('create-draft: a recipe ID that is not the link\'s recipe stops before anything is written', async () => {
  const article = example();
  article.items[0].recipeId = 999;
  const r = await createDraft(article);
  assert.equal(r.code, 1);
  assert.match(r.errors.join('\n'), /items\[0\]\.recipeId/);
  assert.deepEqual(r.site.writes(), []);
});

test('create-draft: a failure after a photo upload names the photo left in the Media library', async () => {
  for (const over of [{ listFails: true }, { postFails: true }]) {
    const article = example();
    sayThree(article);
    article.items.push(external({ image: 'photos/bites.jpg' }));
    await assert.rejects(() => createDraft(article, { site: fakeSite(over), files: ['photos/bites.jpg'] }), /Database is busy[\s\S]*Media library[\s\S]*uploads\/bites\.jpg/);
  }
});

test('create-draft: entries the List did not keep are named to the editor', async () => {
  const r = await createDraft(example(), { site: fakeSite({ keep: (items) => items.slice(0, 1) }) });
  assert.match(r.warnings.join('\n'), /1 of 2 recipes[\s\S]*Miso Salmon Recipe/);
  await assert.rejects(() => createDraft(example(), { site: fakeSite({ keep: () => [] }) }), /no recipes[\s\S]*501/);
});

test('create-draft: the editor\'s photo of another site\'s recipe is uploaded and put on its entry', async () => {
  const article = example();
  sayThree(article);
  article.items.push(external({ image: 'projects/easy-salmon-recipes/photos/Bites é.jpg' }));
  const r = await createDraft(article, { files: ['projects/easy-salmon-recipes/photos/Bites é.jpg'] });
  const upload = r.site.calls.find((c) => c.method === 'POST' && c.url.startsWith(`${API}/media`));
  assert.equal(upload.headers['Content-Type'], 'image/jpeg');
  assert.match(upload.headers['Content-Disposition'], /^attachment; filename="[\w.-]+\.jpg"$/);
  assert.equal(String(upload.body), 'JPEGBYTES');
  const data = r.site.sent('wprm_list').list.items[2].data;
  assert.deepEqual([data.image, data.image_url], [900, 'https://wp.cookitrealgood.com/wp-content/uploads/bites.jpg']);
});

test('create-draft: a photo that cannot be uploaded is told to the editor, and the draft is still made', async () => {
  const article = example();
  sayThree(article);
  article.items.push(external({ image: 'photos/bites.jpg' }));
  const r = await createDraft(article, { site: fakeSite({ uploadFails: true }), files: ['photos/bites.jpg'] });
  assert.equal(r.postId, 777);
  assert.equal(r.site.sent('wprm_list').list.items[2].data.image, 0);
  assert.match(r.warnings.join('\n'), /Salmon Bites[\s\S]*photos\/bites\.jpg[\s\S]*not allowed to upload/);
  const heic = example();
  sayThree(heic);
  heic.items.push(external({ image: 'photos/bites.heic' }));
  const h = await createDraft(heic, { files: ['photos/bites.heic'] });
  assert.match(h.warnings.join('\n'), /photos\/bites\.heic/);
  assert.ok(!h.site.calls.some((c) => c.url.startsWith(`${API}/media`)));
});

test('create-draft: when the post cannot be saved, the editor hears about the List left behind', async () => {
  await assert.rejects(() => createDraft(example(), { site: fakeSite({ postFails: true }) }), /Database is busy[\s\S]*draft List 501/);
});

test('create-draft: a Yoast failure only adds a warning with the text to type', async () => {
  const r = await createDraft(example(), { site: fakeSite({ yoastFails: true }) });
  assert.equal(r.code, 0);
  assert.equal(r.seo, 'failed');
  assert.match(r.warnings.join('\n'), /Yoast[\s\S]*meta description "Try these/);
});
