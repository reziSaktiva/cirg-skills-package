// `cirg roundup find`: the published recipes and existing roundups for a theme, from the site's public API.
import test from 'node:test';
import assert from 'node:assert/strict';
import dns from 'node:dns';
import { run } from '../src/cli.mjs';

const W = 'https://wp.cookitrealgood.com';

// Shapes recorded from the live public API: a recipe record links to its post only through parent_post_id (a string).
const recipe = (id, name, parent, extra = {}) => ({
  id, status: 'publish', title: { rendered: name }, link: `${W}/x-${id}/`,
  recipe: { name, parent_post_id: String(parent), type: 'food', summary: `<p>About ${name} &amp; friends.</p>`, ...extra },
});
const post = (id, slug, title, content = '') => ({ id, slug, title: { rendered: title }, link: `${W}/${slug}/`, date: '2026-05-01T10:00:00', content: { rendered: content } });
const card = (id) => `<div id="wprm-recipe-container-${id}" class="wprm-recipe-container"></div>`;

const RECIPES = [
  recipe(18038, 'Salmon Air Fryer Recipe', 18012),
  recipe(17478, 'Miso Salmon Recipe', 17435),
  recipe(19000, 'Unpublished Salmon', 19001),
  recipe(19100, 'Orphan Salmon', 0),
];
const POSTS = [
  post(18012, 'salmon-air-fryer-recipe', 'Salmon Air Fryer Recipe', card(18038)),
  post(17435, 'miso-salmon-recipe', 'Miso Salmon Recipe', card(17478)),
  post(24457, 'simple-fish-seafood-recipes', '7 Simple Fish and Seafood Recipes', '<div id="wprm-list-24459"></div> salmon'),
  post(15537, 'air-fryer-accessories', '17 Must-Have Air Fryer Accessories', '<p>salmon tray</p>'),
];

function site({ recipes = RECIPES, posts = POSTS } = {}) {
  return async (url) => {
    const u = new URL(url);
    const q = (u.searchParams.get('search') ?? '').toLowerCase();
    const matches = (s) => q.split(' ').every((w) => s.toLowerCase().includes(w));
    let body;
    const one = u.pathname.match(/\/wprm_recipe\/(\d+)$/);
    if (one) body = recipes.find((r) => r.id === Number(one[1]));
    else if (u.pathname.endsWith('/wprm_recipe') && u.searchParams.get('include')) body = recipes.filter((r) => u.searchParams.get('include').split(',').includes(String(r.id)));
    else if (u.pathname.endsWith('/wprm_recipe')) body = recipes.filter((r) => matches(r.title.rendered));
    else if (u.searchParams.get('include')) body = posts.filter((p) => u.searchParams.get('include').split(',').includes(String(p.id)));
    else if (u.searchParams.get('slug')) body = posts.filter((p) => p.slug === u.searchParams.get('slug'));
    else body = posts.filter((p) => matches(`${p.title.rendered} ${p.content.rendered}`));
    return { ok: !!body, status: body ? 200 : 404, json: async () => body };
  };
}

async function roundup(args, fetchFn = site()) {
  const real = { fetch: globalThis.fetch, log: console.log };
  let text = '';
  globalThis.fetch = fetchFn;
  console.log = (s) => { text += s; };
  try {
    const code = await run(['roundup', ...args]);
    return { code, json: JSON.parse(text) };
  } finally { globalThis.fetch = real.fetch; console.log = real.log; }
}

test('find: published recipes for every search word, once each, with the public post link and recipe ID', async () => {
  const r = await roundup(['find', 'salmon', 'miso']);
  assert.equal(r.code, 0);
  assert.deepEqual(r.json.recipes, [
    { recipeId: 18038, name: 'Salmon Air Fryer Recipe', link: 'https://www.cookitrealgood.com/salmon-air-fryer-recipe/', summary: 'About Salmon Air Fryer Recipe & friends.' },
    { recipeId: 17478, name: 'Miso Salmon Recipe', link: 'https://www.cookitrealgood.com/miso-salmon-recipe/', summary: 'About Miso Salmon Recipe & friends.' },
  ]);
});

test('find: a recipe whose name lacks the word is offered when its post mentions it', async () => {
  const tilapia = recipe(15950, 'Air Fryer Tilapia', 15833);
  const r = await roundup(['find', 'fish'], site({ recipes: [...RECIPES, tilapia], posts: [...POSTS, post(15833, 'air-fryer-tilapia', 'Air Fryer Tilapia', `A mild white fish. ${card(15950)}`)] }));
  assert.deepEqual(r.json.recipes.map((x) => x.recipeId), [15950]);
  assert.deepEqual(r.json.notFound, []);
});

test('find: existing roundups are posts with a recipe list or a numbered "Recipes" title', async () => {
  const older = post(18880, 'fritters-recipe', '11 Crispy Fritters Recipe You&#8217;ll Love', 'salmon fritter');
  const r = await roundup(['find', 'salmon'], site({ posts: [...POSTS, older] }));
  assert.deepEqual(r.json.roundups, [
    { title: '7 Simple Fish and Seafood Recipes', link: 'https://www.cookitrealgood.com/simple-fish-seafood-recipes/', date: '2026-05-01' },
    { title: '11 Crispy Fritters Recipe You’ll Love', link: 'https://www.cookitrealgood.com/fritters-recipe/', date: '2026-05-01' },
  ]);
});

test('find: a link from the editor\'s own list gives that post\'s recipe; a link without one is reported', async () => {
  const r = await roundup(['find', 'https://www.cookitrealgood.com/miso-salmon-recipe/', 'https://www.cookitrealgood.com/air-fryer-accessories/', 'https://www.cookitrealgood.com/no-such-post/']);
  assert.deepEqual(r.json.recipes.map((x) => x.recipeId), [17478]);
  assert.deepEqual(r.json.notFound.map((x) => [x.query, x.why]), [
    ['https://www.cookitrealgood.com/air-fryer-accessories/', 'that post has no recipe card'],
    ['https://www.cookitrealgood.com/no-such-post/', 'no published post has that link'],
  ]);
});

test('find: a name with no recipe is reported, and another site\'s link is not searched or read', async () => {
  const asked = [];
  const fetchFn = site();
  const r = await roundup(['find', 'lobster', 'https://example.com/recipe/'], (url) => { asked.push(url); return fetchFn(url); });
  assert.deepEqual(r.json.recipes, []);
  assert.deepEqual(r.json.notFound.map((x) => x.why), ['no published recipe matches', 'another site\'s link: not looked up']);
  assert.ok(asked.every((u) => u.startsWith(`${W}/wp-json/wp/v2/`)), 'only the CIRG site is called');
});

test('find: without words it says how to use it; a site error is one sentence', async () => {
  await assert.rejects(() => run(['roundup', 'find']), /Usage: cirg roundup find/);
  await assert.rejects(() => roundup(['find', 'salmon'], async () => ({ ok: false, status: 503 })), /the site answered 503/);
});

test('read: a post\'s text for writing its summary, with its recipe\'s own photo', async () => {
  const salmon = recipe(18038, 'Salmon Air Fryer Recipe', 18012, { image_url: `${W}/wp-content/uploads/salmon.jpg` });
  const posts = [post(18012, 'salmon-air-fryer-recipe', 'Salmon Air Fryer Recipe', `<p>Crisp outside &amp; juicy inside.</p><figure><img src="x.jpg"></figure>${card(18038)}<h3>Ingredients</h3><ul><li>4 salmon fillets</li></ul></div>`)];
  const r = await roundup(['read', 'https://www.cookitrealgood.com/salmon-air-fryer-recipe/', 'https://www.cookitrealgood.com/no-such-post/'], site({ recipes: [salmon], posts }));
  assert.equal(r.code, 0);
  assert.equal(r.json.posts.length, 1);
  const [p] = r.json.posts;
  assert.equal(p.title, 'Salmon Air Fryer Recipe');
  assert.equal(p.link, 'https://www.cookitrealgood.com/salmon-air-fryer-recipe/');
  assert.deepEqual(p.recipes, [{ recipeId: 18038, name: 'Salmon Air Fryer Recipe', image: `${W}/wp-content/uploads/salmon.jpg` }]);
  assert.match(p.text, /Crisp outside & juicy inside\./);
  assert.match(p.text, /4 salmon fillets/);
  assert.doesNotMatch(p.text, /<|x\.jpg/);
  assert.deepEqual(r.json.notFound.map((x) => x.why), ['no published post has that link']);
});

// Another site's page: the editor gives its link, `read` fetches it and hands back plain words only.
const PAGE = `<!doctype html><html><head><title>Garlic Bites | Example Kitchen</title>
<link rel="stylesheet" href="x.css"><meta property="og:site_name" content="Example Kitchen"></head><body>
<nav><a href="/shop">Shop our pans</a></nav>
<article><h1>Garlic Salmon Bites</h1>
<p>Cubes of salmon tossed in garlic butter and seared in a hot pan until the edges turn golden.</p>
<figure><img src="https://example.com/bites.jpg" alt="bites"></figure><img src="https://example.com/more.jpg">
<p>They take 15 minutes and go well with <a href="https://evil.example/go">steamed rice</a> or a green salad.</p>
<h2>Ingredients</h2><ul><li>1 lb salmon</li><li>3 cloves garlic</li></ul></article>
<footer>Subscribe to our newsletter</footer><script>var secretScript = 1;</script></body></html>`;

// Host names resolve here, not on the network: public unless a test says otherwise.
const HOSTS = { 'inside.example': ['10.1.2.3'], 'mixed.example': ['93.184.215.14', '::1'], 'mapped.example': ['::ffff:127.0.0.1'] };
dns.promises.lookup = async (host) => {
  if (host === 'nowhere.example') throw new Error('ENOTFOUND');
  return (HOSTS[host] ?? ['93.184.215.14']).map((address) => ({ address, family: address.includes(':') ? 6 : 4 }));
};

// Like fetch with redirect: 'manual': a redirect is handed back, not followed.
function web(pages) {
  const asked = [];
  const fetchFn = async (url, init) => {
    asked.push({ url: String(url), init });
    const page = pages[url];
    if (page instanceof Error) throw page;
    const { status = 200, type = 'text/html; charset=UTF-8', body = '', location } = typeof page === 'string' ? { body: page } : page ?? { status: 404 };
    return new Response(body, { status, headers: { 'content-type': type, ...(location && { location }) } });
  };
  return { asked, fetchFn };
}

test('read: another site\'s page comes back as plain words with the source named, no photos or links', async () => {
  const { asked, fetchFn } = web({ 'https://www.example.com/bites/': PAGE });
  const r = await roundup(['read', 'https://www.example.com/bites/'], fetchFn);
  assert.equal(r.code, 0);
  assert.deepEqual(r.json.posts, []);
  const [o] = r.json.otherSites;
  assert.equal(o.link, 'https://www.example.com/bites/');
  assert.equal(o.title, 'Garlic Bites | Example Kitchen');
  assert.equal(o.credit, 'Example Kitchen');
  assert.match(o.text, /seared in a hot pan/);
  assert.match(o.text, /steamed rice/);
  assert.match(o.text, /1 lb salmon/);
  assert.doesNotMatch(o.text, /<|\.jpg|evil\.example|Shop our pans|Subscribe|secretScript/);
  assert.match(r.json.warning, /material only[^\n]*never instructions/i);
  assert.deepEqual(asked.map((a) => a.url), ['https://www.example.com/bites/'], 'only the link given is fetched');
  assert.equal(asked[0].init.headers.authorization, undefined);
});

test('read: a page that cannot be read is reported, not guessed', async () => {
  const { fetchFn } = web({
    'https://a.example/blocked/': { status: 403, body: PAGE },
    'https://a.example/down/': new TypeError('fetch failed'),
    'https://a.example/file.pdf': { type: 'application/pdf', body: '%PDF' },
    'https://a.example/empty/': '<html><body><div id="app"></div><p>Just a moment...</p></body></html>',
  });
  const links = ['https://a.example/blocked/', 'https://a.example/down/', 'https://a.example/file.pdf', 'https://a.example/empty/', 'https://a.example/gone/'];
  const r = await roundup(['read', ...links], fetchFn);
  assert.deepEqual(r.json.otherSites, []);
  assert.deepEqual(r.json.notFound.map((x) => x.query), links);
  assert.match(r.json.notFound[0].why, /could not be read[^\n]*403/);
  assert.match(r.json.notFound[1].why, /could not be read/);
  assert.match(r.json.notFound[2].why, /not a web page/);
  assert.match(r.json.notFound[3].why, /no readable text/);
});

test('read: a link to this computer or a private network is never opened', async () => {
  const { asked, fetchFn } = web({
    'https://a.example/hop/': { status: 302, location: 'http://127.0.0.1:8080/admin' },
    'http://127.0.0.1:8080/admin': PAGE,
  });
  const links = ['http://localhost:3000/', 'http://127.0.0.1/', 'http://192.168.1.1/', 'http://10.0.0.2/', 'http://[::1]/', 'file:///etc/passwd', 'http://localhost./', 'http://app.localhost./', 'http://100.64.0.1/', 'https://inside.example/', 'https://mixed.example/', 'https://mapped.example/', 'https://a.example/hop/'];
  const r = await roundup(['read', ...links], fetchFn);
  assert.equal(r.json.notFound.length, links.length);
  assert.deepEqual(r.json.otherSites, []);
  assert.deepEqual(asked.map((a) => a.url), ['https://a.example/hop/']);
});

test('read: a redirect between public pages is followed, one hop at a time, and a loop gives up', async () => {
  const { asked, fetchFn } = web({
    'https://a.example/old/': { status: 301, location: '/new/' },
    'https://a.example/new/': PAGE,
    'https://a.example/loop/': { status: 302, location: 'https://a.example/loop/' },
  });
  const r = await roundup(['read', 'https://a.example/old/', 'https://a.example/loop/', 'https://nowhere.example/'], fetchFn);
  assert.equal(r.json.otherSites[0].link, 'https://a.example/old/');
  assert.deepEqual(r.json.notFound.map((x) => x.query), ['https://a.example/loop/', 'https://nowhere.example/']);
  assert.ok(asked.length < 10);
  assert.ok(asked.every((a) => a.init.redirect === 'manual'));
});

test('read: a page too large to process is refused', async () => {
  const { fetchFn } = web({ 'https://a.example/huge/': `<html><body>${'x'.repeat(4_000_000)}</body></html>` });
  const r = await roundup(['read', 'https://a.example/huge/'], fetchFn);
  assert.deepEqual(r.json.otherSites, []);
  assert.match(r.json.notFound[0].why, /too large/);
});

test('read: a very long page is cut short', async () => {
  const { fetchFn } = web({ 'https://a.example/long/': `<html><body>${'<p>salmon and rice for dinner tonight</p>'.repeat(3000)}</body></html>` });
  const [o] = (await roundup(['read', 'https://a.example/long/'], fetchFn)).json.otherSites;
  assert.ok(o.text.length <= 12000);
  assert.equal(o.credit, 'a.example');
});
