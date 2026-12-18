// `cirg assistant article` (ADR 0032): find an article and read its SEO state. The public API is an injected fetch and the
// Yoast reads go through a fake WordPress MCP client; nothing is called live.
import test from 'node:test';
import assert from 'node:assert/strict';
import assistant from '../src/commands/assistant.mjs';
import { WpError } from '../src/wp/client.mjs';
import { capture, workFolder } from './posts-fixtures.mjs';

const CATS = [{ id: 4, name: 'Recipes' }, { id: 9, name: 'Air Fryer' }];
const POST = {
  id: 101, slug: 'air-fryer-garlic-bread', date: '2026-10-02T08:00:00', modified: '2026-12-10T08:00:00',
  title: { rendered: '7 Air Fryer Garlic Bread Recipes' }, link: 'https://wp.cookitrealgood.com/air-fryer-garlic-bread/', categories: [4, 9],
  yoast_head_json: { title: '7 Air Fryer Garlic Bread Recipes | CIRG', description: 'Make 8 crisp garlic breads in the air fryer.' },
};
const urls = [];
const site = (posts = [POST]) => async (url) => {
  urls.push(String(url));
  const body = String(url).includes('/categories') ? CATS : posts;
  return { ok: true, json: async () => body };
};
// A fake WordPress MCP client: records every ability it is asked to call.
const fakeWp = (reply) => { const calls = []; return { calls, callAbility: async (name, args) => { calls.push(name); return reply(name, args); } }; };
const run = (d, args, { fetchFn = site(), wp } = {}) => capture(() => assistant({ args: ['article', ...args], flags: {}, cwd: d, fetchFn, wp }));

test('find: topic words return title, date, categories and link from the public API, no login', async () => {
  const d = workFolder();
  const r = await run(d, ['find', 'garlic', 'bread']);
  assert.equal(r.code, 0);
  assert.equal(r.json.step, 'article-find');
  assert.deepEqual(r.json.articles, [{ title: '7 Air Fryer Garlic Bread Recipes', date: '2026-10-02', categories: ['Recipes', 'Air Fryer'], link: 'https://wp.cookitrealgood.com/air-fryer-garlic-bread/', slug: 'air-fryer-garlic-bread' }]);
  assert.ok(urls.some((u) => u.includes('search=garlic%20bread')));
});

const SEO_DATA = { post_id: 101, focus_keyphrase: 'air fryer garlic bread', seo_title: '7 Air Fryer Garlic Bread Recipes | CIRG', meta_description: 'Make 7 crisp garlic breads in the air fryer.' };
const SCORES = { posts: [{ post_id: 101, seo_score: 'good', readability_score: 'ok', inclusive_language_score: 'good' }] };
const yoast = (name) => (name === 'yoast-seo/get-post-seo-data' ? SEO_DATA : SCORES);

test('seo: with the login it returns keyphrase, the three scores, SEO title and meta description', async () => {
  const wp = fakeWp(yoast);
  const r = await run(workFolder(), ['seo', 'air-fryer-garlic-bread'], { wp });
  assert.equal(r.code, 0);
  assert.equal(r.json.step, 'article-seo');
  assert.equal(r.json.article.link, 'https://wp.cookitrealgood.com/air-fryer-garlic-bread/');
  assert.deepEqual(r.json.seo, {
    read: true, focusKeyphrase: 'air fryer garlic bread', seoTitle: '7 Air Fryer Garlic Bread Recipes | CIRG', metaDescription: 'Make 7 crisp garlic breads in the air fryer.',
    scores: { seo: 'good', readability: 'ok', inclusiveLanguage: 'good' },
  });
  assert.deepEqual(r.json.numbers, { checked: true, agree: true, differences: [] });
});

test('seo: without a saved login it says what it could not read and still returns the public fields', async () => {
  const r = await run(workFolder(), ['seo', 'air-fryer-garlic-bread']);
  assert.equal(r.code, 0);
  assert.equal(r.json.seo.read, false);
  assert.match(r.json.seo.note, /could not read the focus keyphrase and the scores/);
  assert.match(r.json.seo.note, /no WordPress login/);
  assert.equal(r.json.article.title, '7 Air Fryer Garlic Bread Recipes');
  assert.equal(r.json.seo.seoTitle, '7 Air Fryer Garlic Bread Recipes | CIRG');
  assert.equal(r.json.seo.metaDescription, 'Make 8 crisp garlic breads in the air fryer.');
});

test('seo: when the Yoast reads are refused (an Editor account) it falls back to the public fields', async () => {
  const wp = fakeWp(() => { throw new WpError('yoast-seo/get-post-seo-data failed: Sorry, you are not allowed to do that.'); });
  const r = await run(workFolder(), ['seo', 'air-fryer-garlic-bread'], { wp });
  assert.equal(r.code, 0);
  assert.equal(r.json.seo.read, false);
  assert.match(r.json.seo.note, /not allowed/);
  assert.equal(r.json.seo.metaDescription, 'Make 8 crisp garlic breads in the air fryer.');
  assert.equal(r.json.seo.scores, undefined);
});

test('seo: numbers that differ between title and meta description are reported', async () => {
  const r = await run(workFolder(), ['seo', 'air-fryer-garlic-bread']); // public: "7" in the title, "8" in the description
  assert.equal(r.json.numbers.agree, false);
  assert.match(r.json.numbers.differences[0], /"7" in the title.*"8" in the description/);
});

test('seo: nothing is reported when there are no numbers', async () => {
  const p = { ...POST, yoast_head_json: { title: 'Garlic Bread | CIRG', description: 'Crisp garlic bread.' } };
  const r = await run(workFolder(), ['seo', 'air-fryer-garlic-bread'], { fetchFn: site([p]) });
  assert.deepEqual(r.json.numbers, { checked: true, agree: true, differences: [] });
});

test('seo: an unknown slug is an error that says so', async () => {
  await assert.rejects(run(workFolder(), ['seo', 'nope'], { fetchFn: site([]) }), /No published article with the slug nope/);
});

const RECENT = [
  { ...POST, id: 101 },
  { ...POST, id: 102, slug: 'garlic-knots', title: { rendered: 'Garlic Knots' }, link: 'https://wp.cookitrealgood.com/garlic-knots/' },
  { ...POST, id: 103, slug: 'focaccia', title: { rendered: 'Focaccia' }, link: 'https://wp.cookitrealgood.com/focaccia/' },
];
const RECENT_SCORES = { posts: [
  { post_id: 101, seo_score: 'good', readability_score: 'good', inclusive_language_score: 'good' },
  { post_id: 102, seo_score: 'bad', readability_score: 'good', inclusive_language_score: 'good' },
  { post_id: 103, seo_score: 'good', readability_score: 'ok', inclusive_language_score: 'good' },
] };

test('low: lists recently modified posts whose Yoast scores are not good, and orders the public read by modified date', async () => {
  const wp = fakeWp(() => RECENT_SCORES);
  urls.length = 0;
  const r = await run(workFolder(), ['low'], { fetchFn: site(RECENT), wp });
  assert.equal(r.code, 0);
  assert.equal(r.json.step, 'article-low');
  assert.deepEqual(r.json.low.map((x) => [x.slug, x.low]), [['garlic-knots', ['seo']], ['focaccia', ['readability']]]);
  assert.ok(urls.some((u) => u.includes('orderby=modified')));
  assert.deepEqual([...new Set(wp.calls)].sort(), ['yoast-seo/get-post-scores']);
});

test('low: without a login or when refused, it says it cannot read the scores and lists nothing', async () => {
  const none = await run(workFolder(), ['low'], { fetchFn: site(RECENT) });
  assert.equal(none.json.read, false);
  assert.deepEqual(none.json.low, []);
  assert.match(none.json.note, /could not read the scores/);
  const refused = await run(workFolder(), ['low'], { fetchFn: site(RECENT), wp: fakeWp(() => { throw new WpError('not allowed'); }) });
  assert.equal(refused.json.read, false);
  assert.match(refused.json.note, /not allowed/);
});

test('no WordPress write ability is ever called, whatever the mode', async () => {
  const wp = fakeWp(yoast);
  await run(workFolder(), ['seo', 'air-fryer-garlic-bread'], { wp });
  await run(workFolder(), ['low'], { fetchFn: site(RECENT), wp });
  assert.ok(wp.calls.length > 0);
  assert.ok(wp.calls.every((n) => /^yoast-seo\/get-/.test(n)), wp.calls.join());
});
