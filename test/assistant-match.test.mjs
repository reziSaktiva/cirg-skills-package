// `cirg assistant match <recipe>` (ADR 0032): Buffer posts matched to a recipe or its article without guessing. Exact where a post
// record holds the Buffer post ID; otherwise by the article's link in the post text; anything else is "unmatched".
// Fixture found files, post records and an injected site fetch only; nothing is called live.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import assistant from '../src/commands/assistant.mjs';
import { RECIPE, capture, workFolder } from './posts-fixtures.mjs';

const NOW = new Date('2026-12-18T10:00:00Z');
const URL_ = `https://www.cookitrealgood.com/${RECIPE}/`;
const live = async () => ({ ok: true, json: async () => [{ slug: RECIPE, link: `https://wp.cookitrealgood.com/${RECIPE}/` }] });
const notLive = async () => ({ ok: true, json: async () => [] });
const FOUND = 'projects/insights/insights-found.json';
const write = (d, rel, text) => { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), text); };
const found = (d, posts) => write(d, FOUND, JSON.stringify({ posts }));
const record = (d, folder, output, v, posts, recipe = RECIPE) => write(d, path.join('output', recipe, folder, output, `v-${v}`, 'buffer.json'), JSON.stringify({ posts }));
const rec = (postId, target = 'instagram-reel') => ({ postId, target, channelId: 'c1', network: 'instagram', type: 'reel', status: 'sent', via: 'buffer' });
const p = (id, service, metrics, text = 'no link here', extra = {}) => ({ id, service, status: 'sent', sentAt: '2026-12-10T12:00:00Z', text, metrics, ...extra });
const match = (d, { flags = { found: FOUND }, fetchFn = live, args = [RECIPE] } = {}) =>
  capture(() => assistant({ args: ['match', ...args], flags, cwd: d, now: NOW, fetchFn }));
const ids = (list) => list.map((x) => x.id);

test('a post with a record is matched exactly, with its recipe version and output', async () => {
  const d = workFolder();
  record(d, 'videos', 'reel', 2, [rec('b-1')]);
  found(d, [p('b-1', 'instagram', { views: 900, reach: 400 })]);
  const r = await match(d);
  assert.equal(r.code, 0);
  assert.equal(r.json.step, 'match');
  assert.equal(r.json.matched.length, 1);
  const m = r.json.matched[0];
  assert.equal(m.id, 'b-1');
  assert.equal(m.by, 'record');
  assert.deepEqual([m.output, m.version, m.target], ['reel', 2, 'instagram-reel']);
  assert.equal(r.json.unmatched.length, 0);
});

test('a post with no record but the article link in its text is matched by link', async () => {
  const d = workFolder();
  found(d, [p('f-1', 'facebook', { impressions: 500, clicks: 20 }, `Try it ${URL_} tonight`)]);
  const r = await match(d);
  assert.deepEqual(r.json.matched.map((x) => [x.id, x.by]), [['f-1', 'link']]);
  assert.equal(r.json.article.url, URL_);
});

test('the link of a longer slug (<slug>-2) is not this article', async () => {
  const d = workFolder();
  found(d, [p('x', 'facebook', { impressions: 500 }, `See ${URL_.replace(/\/$/, '')}-2/`)]);
  const r = await match(d);
  assert.equal(r.json.matched.length, 0);
  assert.deepEqual(ids(r.json.unmatched), ['x']);
});

test('a post with neither a record nor the link is unmatched, never matched by a similar title', async () => {
  const d = workFolder();
  found(d, [p('pin-1', 'pinterest', { impressions: 300, pinClicks: 4 }, 'Air Fryer Garlic Bread (the best!)')]);
  const r = await match(d);
  assert.equal(r.json.matched.length, 0);
  assert.deepEqual(ids(r.json.unmatched), ['pin-1']);
  assert.equal(r.json.networks.length, 0);
});

test('a record in another recipe does not match this one', async () => {
  const d = workFolder();
  record(d, 'videos', 'reel', 1, [rec('other-1')], 'cheesy-toast');
  found(d, [p('other-1', 'instagram', { views: 500, reach: 300 })]);
  const r = await match(d);
  assert.deepEqual(ids(r.json.unmatched), ['other-1']);
});

test('one block per network with its own metrics; totals only for metrics every post in the network reports', async () => {
  const d = workFolder();
  record(d, 'videos', 'reel', 1, [rec('i-1'), rec('i-2')]);
  found(d, [
    p('i-1', 'instagram', { views: 600, reach: 300, saves: 10, shares: 2 }),
    p('i-2', 'instagram', { views: 400, reach: 250, saves: 5 }),
    p('f-1', 'facebook', { impressions: 700, reach: 200, clicks: 30 }, URL_),
  ]);
  const r = await match(d);
  const n = Object.fromEntries(r.json.networks.map((x) => [x.service, x]));
  assert.deepEqual(Object.keys(n).sort(), ['facebook', 'instagram']);
  assert.equal(n.instagram.posts.length, 2);
  assert.equal(n.instagram.totals.views, 1000);
  assert.equal(n.instagram.totals.reach, 550);
  assert.equal(n.instagram.totals.saves, 15);
  assert.equal(n.instagram.totals.shares, undefined, 'one Instagram post did not report shares');
  assert.equal(n.facebook.totals.clicks, 30);
  assert.equal(n.facebook.totals.views, undefined);
  assert.deepEqual(r.json.totals, { postCount: 3 }, 'reach and views mean different things per network, so only the count is added across networks');
});

test('across networks only metrics that mean the same everywhere are added', async () => {
  const d = workFolder();
  found(d, [p('i', 'instagram', { views: 600, reach: 300, reactions: 5, comments: 1 }, URL_), p('f', 'facebook', { impressions: 700, reactions: 7, comments: 2 }, URL_)]);
  const r = await match(d);
  assert.deepEqual(r.json.totals, { postCount: 2, reactions: 12, comments: 3 });
});

test('two posts of 60 impressions: each post is too few on its own, the network total of 120 is judged by the same rule as insights', async () => {
  const d = workFolder();
  found(d, [p('f-1', 'facebook', { impressions: 60, clicks: 3, reactions: 3 }, URL_), p('f-2', 'facebook', { impressions: 60, clicks: 3, reactions: 3 }, URL_)]);
  const n = (await match(d)).json.networks[0];
  assert.deepEqual(n.posts.map((x) => x.judged), [false, false]);
  assert.equal(n.postsJudged, 0);
  assert.equal(n.judged, true);
  assert.equal(n.rate, 10);
});

test('a network total under 100 is not judged; 100 is (the same boundary as insights)', async () => {
  for (const [a, b, judged] of [[49, 50, false], [50, 50, true]]) {
    const d = workFolder();
    found(d, [p('f-1', 'facebook', { impressions: a }, URL_), p('f-2', 'facebook', { impressions: b }, URL_)]);
    const n = (await match(d)).json.networks[0];
    assert.equal(n.judged, judged);
    if (!judged) { assert.equal(n.rate, null); assert.equal(n.note, 'too few views to judge'); }
  }
});

test('a network with no judged metric (YouTube) is not called "too few views"', async () => {
  const d = workFolder();
  found(d, [p('y', 'youtube', { views: 5000 }, URL_)]);
  const r = await match(d);
  const n = r.json.networks[0];
  assert.equal(n.judged, false);
  assert.match(n.note, /no rate/);
  assert.equal(n.posts[0].tooFewViews, undefined);
  assert.match(n.posts[0].note, /no rate/);
});

test('under 100 reach or impressions: raw counts with "too few views to judge", no rate', async () => {
  const d = workFolder();
  found(d, [p('f-1', 'facebook', { impressions: 99, clicks: 10, reactions: 5 }, URL_), p('f-2', 'facebook', { impressions: 100, clicks: 10, reactions: 5 }, URL_)]);
  const r = await match(d);
  const [f1, f2] = r.json.networks[0].posts;
  assert.equal(f1.judged, false);
  assert.equal(f1.rate, null);
  assert.equal(f1.tooFewViews, 'too few views to judge');
  assert.equal(f1.metrics.impressions, 99);
  assert.equal(f2.judged, true);
  assert.equal(f2.rate, 15);
});

test('posts first made on the network, with the link in their text, are included', async () => {
  const d = workFolder();
  found(d, [p('t-1', 'tiktok', { views: 200, reach: 150, watchTime: 40 }, `link in bio ${URL_}`, { via: 'network' })]);
  const r = await match(d);
  assert.deepEqual(ids(r.json.matched), ['t-1']);
  assert.ok(r.json.dataNotes.some((n) => n.kind === 'tiktok'));
});

test('an article with no matched posts says so plainly and counts the unmatched posts', async () => {
  const d = workFolder();
  found(d, [p('a', 'pinterest', { impressions: 300 }, 'pin'), p('b', 'instagram', { views: 300, reach: 200 }, 'reel')]);
  const r = await match(d);
  assert.equal(r.json.matched.length, 0);
  assert.match(r.json.summary, /No posts matched/);
  assert.match(r.json.summary, /2 posts unmatched/);
});

test('an article that is not live still matches by record, and says there is no link to match', async () => {
  const d = workFolder();
  record(d, 'images', 'hero', 1, [rec('i-1')]);
  found(d, [p('i-1', 'instagram', { views: 500, reach: 300 }), p('z', 'facebook', { impressions: 500 }, URL_)]);
  const r = await match(d, { fetchFn: notLive });
  assert.deepEqual(ids(r.json.matched), ['i-1']);
  assert.deepEqual(ids(r.json.unmatched), ['z']);
  assert.match(r.json.article.note, /not live/);
});

test('--link names the article address when the site is not asked', async () => {
  const d = workFolder();
  found(d, [p('f-1', 'facebook', { impressions: 500 }, 'see https://www.cookitrealgood.com/some-article/ now')]);
  const r = await match(d, { flags: { found: FOUND, link: 'https://www.cookitrealgood.com/some-article/' }, fetchFn: async () => { throw new Error('no call'); }, args: [] });
  assert.deepEqual(ids(r.json.matched), ['f-1']);
});

test('needs --found and a recipe (or --link); writes nothing', async () => {
  const d = workFolder();
  await assert.rejects(() => match(d, { flags: {} }), /--found/);
  await assert.rejects(() => match(d, { args: [] }), /Usage/);
  found(d, []);
  const before = fs.readdirSync(d, { recursive: true }).sort();
  await match(d);
  assert.deepEqual(fs.readdirSync(d, { recursive: true }).sort(), before);
});
