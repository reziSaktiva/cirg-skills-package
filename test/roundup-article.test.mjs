// `cirg roundup validate`: the roundup article file (roundup.json) is checked before the result file is written.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../src/cli.mjs';

const S = 'https://www.cookitrealgood.com';
const p = (t) => `<!-- wp:paragraph -->\n<p>${t}</p>\n<!-- /wp:paragraph -->`;
const h2 = (t) => `<!-- wp:heading -->\n<h2 class="wp-block-heading">${t}</h2>\n<!-- /wp:heading -->`;
const faq = (n) => {
  const q = Array.from({ length: n }, (_, i) => ({ id: `faq-question-179517318700${i}`, question: `Q${i}?`, answer: 'A.', jsonQuestion: `Q${i}?`, jsonAnswer: 'A.', images: [] }));
  return `<!-- wp:yoast/faq-block ${JSON.stringify({ questions: q })} -->\n<div class="schema-faq wp-block-yoast-faq-block"></div>\n<!-- /wp:yoast/faq-block -->`;
};
const content = ({ questions = 4, more = true, link = `${S}/seafood-roundup/`, n = 2 } = {}) => [
  p('These easy salmon recipes are quick.'), h2('WHY YOU’LL LOVE THESE RECIPES'), p('Reasons.'), h2(`${n} EASY SALMON RECIPES`), '[[RECIPE_LIST]]',
  h2('TIPS'), p('Tips.'), h2('FAQS'), faq(questions),
  ...(more ? [h2('MORE RECIPE COLLECTIONS'), p(`<a href="${link}">Seafood</a>`)] : []), p('Which one will you try?'),
].join('\n\n');

const item = (id, slug) => ({ source: 'internal', recipeId: id, name: slug, link: `${S}/${slug}/`, summary: 'Crisp salmon. Ready in 20 minutes.', image: `https://wp.cookitrealgood.com/${slug}.jpg` });
const article = (over = {}) => ({
  title: '2 Easy Salmon Recipes',
  slug: 'easy-salmon-recipes',
  categories: ['Recipes', 'Recipe Roundups'],
  tags: ['salmon'],
  seo: { focus_keyphrase: 'easy salmon recipes', meta_description: 'Try these easy salmon recipes for quick dinners, from crisp air fryer salmon to sticky miso fillets, all ready in under half an hour.' },
  related_keywords: ['salmon dinner ideas'],
  story_source: 'editor',
  items: [item(18038, 'salmon-air-fryer-recipe'), item(17478, 'miso-salmon-recipe')],
  content: content(),
  please_check: [],
  ...over,
});

// The public API: each of our posts, with its recipe card.
const CARDS = { 'salmon-air-fryer-recipe': 18038, 'miso-salmon-recipe': 17478 };
async function site(url) {
  const slug = new URL(url).searchParams.get('slug');
  return new Response(JSON.stringify(CARDS[slug] ? [{ content: { rendered: `<div id="wprm-recipe-container-${CARDS[slug]}"></div>` } }] : []));
}

async function validate(a, files = [], fetchFn = site) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));
  fs.mkdirSync(path.join(cwd, 'reference'), { recursive: true });
  fs.writeFileSync(path.join(cwd, 'reference', 'links.md'), ['salmon-air-fryer-recipe', 'miso-salmon-recipe', 'seafood-roundup'].map((s) => `- ${S}/${s}/ ${s} [Recipes]`).join('\n'));
  fs.writeFileSync(path.join(cwd, 'reference', 'tags.md'), '- salmon (3)\n');
  for (const f of files) {
    fs.mkdirSync(path.dirname(path.join(cwd, f)), { recursive: true });
    fs.writeFileSync(path.join(cwd, f), 'jpg');
  }
  fs.writeFileSync(path.join(cwd, 'roundup.json'), typeof a === 'string' ? a : JSON.stringify(a));
  const real = { cwd: process.cwd(), log: console.log, fetch: globalThis.fetch };
  globalThis.fetch = fetchFn;
  let text = '';
  process.chdir(cwd);
  console.log = (s) => { text += s; };
  try {
    const code = await run(['roundup', 'validate', 'roundup.json']);
    return { code, ...JSON.parse(text) };
  } finally { process.chdir(real.cwd); console.log = real.log; globalThis.fetch = real.fetch; }
}

const errorsOf = async (over) => (await validate(article(over))).errors.join('\n');

test('validate: a whole article passes; with fewer than 5 recipes it only warns', async () => {
  const r = await validate(article());
  assert.deepEqual(r.errors, []);
  assert.equal(r.code, 0);
  assert.match(r.warnings.join('\n'), /fewer than 5/i);
});

test('validate: the SEO fields, categories, tags and internal links follow the recipe draft rules', async () => {
  assert.match(await errorsOf({ title: '' }), /title is required/);
  assert.match(await errorsOf({ slug: 'Easy Salmon' }), /slug/);
  assert.match(await errorsOf({ categories: ['Recipes'] }), /Recipe Roundups/);
  assert.match(await errorsOf({ tags: ['trout'] }), /Tag not on the site: "trout"/);
  assert.match(await errorsOf({ seo: { focus_keyphrase: 'Easy Salmon', meta_description: 'Short.' } }), /lower case[\s\S]*120 to 140/);
  assert.match(await errorsOf({ seo: undefined }), /seo is required/);
  assert.match(await errorsOf({ content: content({ link: `${S}/made-up/` }) }), /Internal link not in the link index/);
});

test('validate: the article has the shape of a roundup', async () => {
  const good = content();
  assert.match(await errorsOf({ content: good.replace('[[RECIPE_LIST]]', '') }), /\[\[RECIPE_LIST\]\] exactly once/);
  assert.match(await errorsOf({ content: good.replace('WHY YOU’LL LOVE THESE RECIPES', 'ABOUT') }), /Why you.ll love/i);
  assert.match(await errorsOf({ content: good.replace('>TIPS<', '>NOTES<') }), /Tips/);
  assert.match(await errorsOf({ content: content({ questions: 1 }) }), /2 to 5/);
  assert.match(await errorsOf({ content: content({ questions: 6 }) }), /2 to 5/);
  assert.match(await errorsOf({ content: content({ more: false }) }), /more roundups/i);
  assert.match(await errorsOf({ content: `${good}\n<img src="x.jpg">` }), /<img>/);
  assert.match(await errorsOf({ content: `${good}\n<!-- wp:paragraph -->` }), /Block comments do not match/);
});

test('validate: every entry keeps its recipe ID, link and a 2 to 3 sentence summary', async () => {
  const [a, b] = article().items;
  assert.match(await errorsOf({ items: [{ ...a, recipeId: undefined }, b] }), /items\[0\]\.recipeId/);
  assert.match(await errorsOf({ items: [{ ...a, link: `${S}/made-up/` }, b] }), /items\[0\][^\n]*link index/);
  assert.match(await errorsOf({ items: [{ ...a, summary: 'One sentence of 1.5 lb salmon.' }, b] }), /items\[0\]\.summary/);
  assert.match(await errorsOf({ items: [{ ...a, summary: 'One. Two. Three. Four.' }, b] }), /items\[0\]\.summary/);
  assert.match(await errorsOf({ items: [{ ...a, summary: '<p>One. Two.</p>' }, b] }), /items\[0\]\.summary/);
  assert.match(await errorsOf({ items: [a, a] }), /twice/);
  assert.match(await errorsOf({ items: [a] }), /title says 2 but the list has 1/);
  assert.match(await errorsOf({ items: [] }), /at least one/);
  const bare = await validate(article({ items: [{ ...a, image: '' }, b] }));
  assert.match(bare.warnings.join('\n'), /items\[0\][^\n]*photo/);
});

test('validate: our recipe ID must be the recipe card of that entry\'s own post', async () => {
  const [a, b] = article().items;
  assert.match(await errorsOf({ items: [{ ...a, recipeId: 17999 }, b] }), /items\[0\]\.recipeId[^\n]*not the recipe[^\n]*salmon-air-fryer-recipe/);
  const gone = await validate(article(), [], async () => new Response('[]'));
  assert.match(gone.errors.join('\n'), /items\[1\]\.recipeId/);
  await assert.rejects(() => validate(article(), [], async () => { throw new TypeError('fetch failed'); }), /Could not read the site/);
});

test('validate: a photo file must be inside the work folder, and our own recipes keep their web photo', async () => {
  const [a, b] = article().items;
  const other = { source: 'external', name: 'Salmon Bites', link: 'https://example.com/bites/', credit: 'Example', summary: 'Small bites. Great for parties.' };
  const outside = path.join(os.tmpdir(), `cirg-outside-${process.pid}.jpg`);
  fs.writeFileSync(outside, 'jpg');
  try {
    for (const image of [outside, `../${path.basename(outside)}`]) {
      const r = await validate(article({ title: '3 Easy Salmon Recipes', content: content({ n: 3 }), items: [a, b, { ...other, image }] }));
      assert.match(r.errors.join('\n'), /items\[2\]\.image[^\n]*work folder/);
    }
  } finally { fs.rmSync(outside); }
  assert.match(await errorsOf({ items: [{ ...a, image: 'footage/x.jpg' }, b] }), /items\[0\]\.image/);
});

test('validate: another site\'s recipe names its source, has no recipe ID, and never outnumbers ours', async () => {
  const [a, b] = article().items;
  const other = { source: 'external', name: 'Salmon Bites', link: 'https://example.com/bites/', credit: 'example.com', summary: 'Small bites. Great for parties.' };
  assert.deepEqual((await validate(article({ title: '3 Easy Salmon Recipes', content: content({ n: 3 }), items: [a, b, other] }))).errors, []);
  assert.match(await errorsOf({ items: [a, { ...other, credit: '' }] }), /items\[1\]\.credit/);
  assert.match(await errorsOf({ items: [a, { ...other, recipeId: 5 }] }), /items\[1\][^\n]*recipeId/);
  assert.match(await errorsOf({ items: [a, { ...other, link: `${S}/miso-salmon-recipe/` }] }), /items\[1\]\.link/);
  assert.match(await errorsOf({ items: [a, other] }), /majority/);
});

test('validate: another site\'s recipe takes only a photo file the editor supplied, and our own link is not another site\'s', async () => {
  const [a, b] = article().items;
  const other = { source: 'external', name: 'Salmon Bites', link: 'https://example.com/bites/', credit: 'Example', summary: 'Small bites. Great for parties.' };
  const with3 = (extra, files) => validate(article({ title: '3 Easy Salmon Recipes', content: content({ n: 3 }), items: [a, b, { ...other, ...extra }] }), files);
  assert.deepEqual((await with3({ image: 'projects/easy-salmon-recipes/photos/bites.jpg' }, ['projects/easy-salmon-recipes/photos/bites.jpg'])).errors, []);
  assert.deepEqual((await with3({ image: '' })).errors, []);
  assert.match((await with3({ image: 'https://example.com/bites.jpg' })).errors.join('\n'), /items\[2\]\.image[^\n]*not a link/);
  assert.match((await with3({ image: '//example.com/bites.jpg' })).errors.join('\n'), /items\[2\]\.image[^\n]*not a link/);
  assert.match((await with3({ image: 'photos/missing.jpg' })).errors.join('\n'), /items\[2\]\.image[^\n]*not found/);
  assert.match((await with3({ link: 'https://cookitrealgood.com/miso-salmon-recipe/' })).errors.join('\n'), /items\[2\]\.link/);
});

test('validate: story_source says where the kitchen story came from', async () => {
  assert.match(await errorsOf({ story_source: undefined }), /story_source/);
  assert.match(await errorsOf({ story_source: 'written' }), /story_source must be/);
  for (const story_source of ['editor', 'answers', 'none']) assert.equal(await errorsOf({ story_source }), '');
});

test('validate: the intro, list heading and meta description give the number of recipes on the list', async () => {
  const found = await errorsOf({ content: content({ n: 3 }).replace('These easy', 'These four easy') });
  assert.match(found, /list heading says "3 EASY SALMON RECIPES" but the list has 2/);
  assert.match(found, /intro says "four easy salmon recipes" but the list has 2/);
  const seo = { ...article().seo, meta_description: 'Try 8 easy salmon and rice recipes for quick dinners, from crisp air fryer fillets to sticky miso ones, all ready in half an hour.' };
  assert.match(await errorsOf({ seo }), /meta description says "8 easy salmon and rice recipes"/);
  const fine = content().replace('are quick.', 'are quick: 20 minute dinners, 5 ingredient sides, and <a href="' + S + '/seafood-roundup/">7 seafood recipes</a> for later.');
  assert.equal(await errorsOf({ content: fine }), '');
});


test('validate: a file that is not JSON, or no file, is one plain sentence', async () => {
  await assert.rejects(() => validate('{'), /Cannot read roundup\.json as JSON/);
  await assert.rejects(() => run(['roundup', 'validate']), /Usage: cirg roundup/);
});
