// `cirg roundup find`: the published recipes and existing roundups for a theme, from the site's public API.
import test from 'node:test';
import assert from 'node:assert/strict';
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

test('read: a post\'s text for writing its summary, with its recipe\'s own photo and total time', async () => {
  const salmon = recipe(18038, 'Salmon Air Fryer Recipe', 18012, { image_url: `${W}/wp-content/uploads/salmon.jpg`, total_time: '20' });
  const posts = [post(18012, 'salmon-air-fryer-recipe', 'Salmon Air Fryer Recipe', `<p>Crisp outside &amp; juicy inside.</p><figure><img src="x.jpg"></figure>${card(18038)}<h3>Ingredients</h3><ul><li>4 salmon fillets</li></ul></div>`)];
  const r = await roundup(['read', 'https://www.cookitrealgood.com/salmon-air-fryer-recipe/', 'https://www.cookitrealgood.com/no-such-post/', 'https://example.com/recipe/'], site({ recipes: [salmon], posts }));
  assert.equal(r.code, 0);
  assert.equal(r.json.posts.length, 1);
  const [p] = r.json.posts;
  assert.equal(p.title, 'Salmon Air Fryer Recipe');
  assert.equal(p.link, 'https://www.cookitrealgood.com/salmon-air-fryer-recipe/');
  assert.deepEqual(p.recipes, [{ recipeId: 18038, name: 'Salmon Air Fryer Recipe', image: `${W}/wp-content/uploads/salmon.jpg`, totalMinutes: 20 }]);
  assert.match(p.text, /Crisp outside & juicy inside\./);
  assert.match(p.text, /4 salmon fillets/);
  assert.doesNotMatch(p.text, /<|x\.jpg/);
  assert.deepEqual(r.json.notFound.map((x) => x.why), ['no published post has that link', 'another site\'s link: not looked up']);
});
