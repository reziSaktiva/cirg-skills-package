// `cirg assistant insights` (ADR 0032): totals, per-network rankings, the 100 reach/impression rule and data notes,
// worked out from a found file the agent saved after reading Buffer. Fixture found files only; Buffer is never called.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import assistant from '../src/commands/assistant.mjs';
import { capture, workFolder } from './posts-fixtures.mjs';

const NOW = new Date('2026-12-18T10:00:00Z');
const FOUND = 'projects/insights/insights-found.json';
const found = (d, body) => { fs.mkdirSync(path.join(d, 'projects/insights'), { recursive: true }); fs.writeFileSync(path.join(d, FOUND), JSON.stringify(body)); };
const insights = (d, flags = { found: FOUND }) => capture(() => assistant({ args: ['insights'], flags, cwd: d, now: NOW }));
const ch = (service, current, prior = {}, extra = {}) => ({ id: `${service}-1`, name: `CIRG ${service}`, service, current, prior, ...extra });
const base = { timezone: 'America/New_York', period: { from: '2026-11-18', to: '2026-12-17' }, prior: { from: '2026-10-19', to: '2026-11-17' } };
const sent = '2026-12-10T12:00:00Z';
const p = (id, service, metrics, extra = {}) => ({ id, service, status: 'sent', sentAt: sent, text: `post ${id}`, metrics, ...extra });

test('totals per channel with the change against the prior period, and the period echoed', async () => {
  const d = workFolder();
  found(d, { ...base, channels: [ch('facebook', { impressions: 1000, clicks: 50, reactions: 30, comments: 10, postCount: 4 }, { impressions: 800, clicks: 40, postCount: 3 })], posts: [] });
  const r = await insights(d);
  assert.equal(r.code, 0);
  assert.equal(r.json.step, 'insights');
  assert.deepEqual(r.json.period, { from: '2026-11-18', to: '2026-12-17', timezone: 'America/New_York', prior: { from: '2026-10-19', to: '2026-11-17' } });
  const c = r.json.channels[0];
  assert.equal(c.service, 'facebook');
  assert.equal(c.current.impressions, 1000);
  assert.equal(c.change.impressions, 25);
  assert.equal(c.change.clicks, 25);
  assert.equal(r.json.totals.postCount, 4);
  assert.equal(r.json.totals.impressions, 1000);
});

test('99 impressions is too few to judge: raw counts, no rate, no change; 100 gets a rate', async () => {
  for (const [n, judged] of [[99, false], [100, true]]) {
    const d = workFolder();
    found(d, { ...base, channels: [ch('facebook', { impressions: n, clicks: 10, reactions: 5 }, { impressions: 100, clicks: 1 })], posts: [] });
    const c = (await insights(d)).json.channels[0];
    assert.equal(c.judged, judged);
    assert.equal(c.current.impressions, n);
    if (judged) { assert.equal(c.rate, 15); assert.equal(c.tooFewViews, undefined); assert.equal(c.change.impressions, 0); }
    else { assert.equal(c.rate, null); assert.equal(c.change, null); assert.equal(c.tooFewViews, 'too few views to judge'); }
  }
});

test('the judged metric is reach for Instagram and TikTok, impressions for Facebook and Pinterest', async () => {
  const d = workFolder();
  found(d, { ...base, channels: [
    ch('instagram', { views: 5000, reach: 99 }), ch('tiktok', { views: 5000, reach: 100 }),
    ch('pinterest', { impressions: 100 }), ch('facebook', { impressions: 99, reach: 5000 }),
  ], posts: [] });
  const j = Object.fromEntries((await insights(d)).json.channels.map((c) => [c.service, c.judged]));
  assert.deepEqual(j, { instagram: false, tiktok: true, pinterest: true, facebook: false });
});

test('best posts per network ranked by the network metrics; posts under 100 are listed raw, never ranked', async () => {
  const d = workFolder();
  found(d, { ...base, channels: [], posts: [
    p('a', 'facebook', { impressions: 500, clicks: 5 }), p('b', 'facebook', { impressions: 300, clicks: 40 }),
    p('c', 'facebook', { impressions: 99, clicks: 90 }), p('d', 'instagram', { views: 900, reach: 200 }),
    p('e', 'instagram', { views: 2000, reach: 150 }), p('f', 'pinterest', { impressions: 10, pinClicks: 3 }),
  ] });
  const n = Object.fromEntries((await insights(d)).json.networks.map((x) => [x.service, x]));
  assert.deepEqual(n.facebook.best.byImpressions.map((x) => x.id), ['a', 'b']);
  assert.deepEqual(n.facebook.best.byClicks.map((x) => x.id), ['b', 'a']);
  assert.deepEqual(n.facebook.tooFewViews.map((x) => x.id), ['c']);
  assert.equal(n.facebook.tooFewViews[0].metrics.impressions, 99);
  assert.deepEqual(n.instagram.best.byViews.map((x) => x.id), ['e', 'd']);
  assert.deepEqual(n.instagram.best.byReach.map((x) => x.id), ['d', 'e']);
  assert.equal(n.pinterest.best, null);
  assert.match(n.pinterest.note, /too few views to judge/);
  assert.equal(n.facebook.worst.id, 'b', 'lowest judged post by the first metric (impressions)');
  assert.equal(n.pinterest.worst, null);
});

test('TikTok ranks by views and watch time', async () => {
  const d = workFolder();
  found(d, { ...base, channels: [], posts: [p('x', 'tiktok', { views: 300, reach: 200, watchTime: 10 }), p('y', 'tiktok', { views: 900, reach: 150, watchTime: 5 })] });
  const t = (await insights(d)).json.networks.find((x) => x.service === 'tiktok');
  assert.deepEqual(t.best.byViews.map((x) => x.id), ['y', 'x']);
  assert.deepEqual(t.best.byWatchTime.map((x) => x.id), ['x', 'y']);
});

test('data notes appear only when they apply', async () => {
  const d = workFolder();
  found(d, { ...base, channels: [ch('facebook', { impressions: 1000, clicks: 1, reach: 800 })], posts: [p('a', 'facebook', { impressions: 500, clicks: 5, reach: 400 })] });
  const kinds = (r) => r.json.dataNotes.map((n) => n.kind);
  assert.deepEqual(kinds(await insights(d)), ['visible-only']);

  found(d, { ...base, channels: [ch('tiktok', { views: 500, reach: 300 })], posts: [p('a', 'tiktok', { views: 500, reach: 300 }, { sentAt: '2026-11-01T00:00:00Z' })] });
  const k = kinds(await insights(d));
  assert.ok(k.includes('tiktok') && k.includes('old-posts') && k.includes('visible-only'));

  found(d, { ...base, channels: [ch('instagram', { views: 500, reach: 300 })], posts: [p('a', 'instagram', { views: 500, reach: 300 })] });
  assert.ok(kinds(await insights(d)).includes('zero-metric'), 'saves, shares and follows are missing and show as 0');
});

test('errors: no --found, missing file, bad JSON, no lists', async () => {
  const d = workFolder();
  await assert.rejects(insights(d, {}), /--found/);
  await assert.rejects(insights(d), /does not exist/);
  fs.mkdirSync(path.join(d, 'projects/insights'), { recursive: true });
  fs.writeFileSync(path.join(d, FOUND), 'nope');
  await assert.rejects(insights(d), /not valid JSON/);
  found(d, { period: {} });
  await assert.rejects(insights(d), /"channels" or "posts"/);
});

test('it writes nothing: no log row, no output file', async () => {
  const d = workFolder();
  found(d, { ...base, channels: [], posts: [] });
  await insights(d);
  assert.deepEqual(fs.readdirSync(d).sort(), ['projects']);
});

const kindsOf = (r) => r.json.dataNotes.map((n) => n.kind);

test('no data note when no limit applies: recent posts, every metric the network leaves out is there, no channel totals', async () => {
  const d = workFolder();
  found(d, { ...base, channels: [], posts: [p('a', 'facebook', { impressions: 500, clicks: 5, reach: 400 })] });
  assert.deepEqual((await insights(d)).json.dataNotes, []);
});

test('a genuine 0 on a metric the network reports is not a zero-metric note; a metric it leaves out is', async () => {
  const d = workFolder();
  found(d, { ...base, channels: [], posts: [p('a', 'facebook', { impressions: 500, clicks: 0, reach: 400 })] });
  assert.deepEqual(kindsOf(await insights(d)), []);
  found(d, { ...base, channels: [], posts: [p('a', 'facebook', { impressions: 500, clicks: 3 })] });
  assert.deepEqual(kindsOf(await insights(d)), ['zero-metric']);
});

test('the visible-only note appears when channel totals are shown, not for a plain list of posts', async () => {
  const d = workFolder();
  found(d, { ...base, channels: [ch('facebook', { impressions: 1000, clicks: 1, reach: 800 })], posts: [] });
  assert.deepEqual(kindsOf(await insights(d)), ['visible-only']);
});

test('the old-posts note also reads a post that only has a due date', async () => {
  const d = workFolder();
  found(d, { ...base, channels: [], posts: [{ id: 'a', service: 'facebook', status: 'scheduled', dueAt: '2026-10-01T00:00:00Z', text: 'x', metrics: { impressions: 500, clicks: 1, reach: 1 } }] });
  assert.deepEqual(kindsOf(await insights(d)), ['old-posts']);
});

test('a network with no judged metric (YouTube) is not called "too few views"; it says there is no rate', async () => {
  const d = workFolder();
  found(d, { ...base, channels: [ch('youtube', { views: 5000, postCount: 2 })], posts: [p('y', 'youtube', { views: 5000 })] });
  const r = await insights(d);
  const c = r.json.channels[0];
  assert.equal(c.judged, false);
  assert.equal(c.tooFewViews, undefined);
  assert.match(c.note, /no rate/);
  const n = r.json.networks[0];
  assert.deepEqual(n.tooFewViews, []);
  assert.doesNotMatch(n.note, /too few/);
  assert.doesNotMatch(r.json.summary, /too few/i);
});

test('TikTok is judged on views, unless reach is present, and 99/100 is the boundary', async () => {
  const d = workFolder();
  found(d, { ...base, channels: [ch('tiktok', { views: 99 }), ch('tiktok', { views: 100 }), ch('tiktok', { views: 5000, reach: 99 })], posts: [] });
  assert.deepEqual((await insights(d)).json.channels.map((c) => c.judged), [false, true, false]);
});

test('a prior period of a different length is rejected', async () => {
  const d = workFolder();
  found(d, { ...base, prior: { from: '2026-11-01', to: '2026-11-17' }, channels: [], posts: [] });
  await assert.rejects(insights(d), /not the same length/);
});
