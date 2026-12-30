// `cirg assistant progress <recipe>` (ADR 0032): where a recipe is in the recipe workflow, read from a generated work folder.
// The site is an injected fetch and Buffer is a found file; nothing is called live.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import assistant from '../src/commands/assistant.mjs';
import { ROLE_NAMES } from '../src/images/roles.mjs';
import { RECIPE, capture, workFolder, writeImageVersion, writeVideoVersion, readJson } from './posts-fixtures.mjs';

const NOW = new Date('2026-12-18T10:00:00Z');
const live = async () => ({ ok: true, json: async () => [{ slug: RECIPE, link: `https://wp.cookitrealgood.com/${RECIPE}/` }] });
const notLive = async () => ({ ok: true, json: async () => [] });
const down = async () => ({ ok: false, status: 503 });
const progress = (d, { flags = {}, fetchFn = notLive, recipe = RECIPE } = {}) =>
  capture(() => assistant({ args: ['progress', recipe], flags, cwd: d, now: NOW, fetchFn }));
const statuses = (r) => Object.fromEntries((r.json ?? r).steps.map((s) => [s.n, s.status]));

const write = (d, rel, text = '{}') => { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), text); };
const record = (d, output, folder, v, posts) => write(d, path.join('output', RECIPE, folder, output, `v-${v}`, 'buffer.json'), JSON.stringify({ posts }));
const post = (target, status = 'scheduled', extra = {}) => ({ postId: `${target}-id`, target, channelId: 'c1', network: 'x', type: 'post', status, scheduledAt: null, via: 'buffer', ...extra });
const allImages = async (d) => { for (const role of ROLE_NAMES) await writeImageVersion(d, role); };

test('a recipe with only footage: steps 1, 2 and 5 are fixed, the rest not started, next is the draft', async () => {
  const d = workFolder();
  write(d, `footage/${RECIPE}/a.txt`, 'x');
  const r = await progress(d);
  assert.equal(r.code, 0);
  assert.equal(r.json.step, 'progress');
  assert.deepEqual(statuses(r.json), { 1: 'not tracked', 2: 'by hand', 3: 'not started', 4: 'not started', 5: 'by hand', 6: 'not started', 7: 'not started', 8: 'not started' });
  assert.equal(r.json.steps.length, 8);
  assert.deepEqual([r.json.next.n, r.json.next.skill], [3, 'cirg-create-recipe-draft']);
});

test('the draft file marks step 3 done and next is the images', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/draft/draft.json`, JSON.stringify({ slug: RECIPE }));
  const r = await progress(d);
  assert.equal(statuses(r.json)[3], 'done');
  assert.deepEqual([r.json.next.n, r.json.next.skill], [4, 'cirg-image-edit']);
});

test('a draft log row for the recipe also marks step 3 done', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/x.txt`, 'x');
  write(d, 'logs/draft-recipe/log.md', `| title | date | time | status | path results | draft-recipe | notes |\n| --- | --- | --- | --- | --- | --- | --- |\n| Garlic bread | 2026-12-01 | 09:00 | done | projects/${RECIPE}/draft/draft.json | not posted |  |\n`);
  assert.equal(statuses((await progress(d)).json)[3], 'done');
});

test('step 4 is done only when all eight images exist; some of them is shown in the detail', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/draft/draft.json`, JSON.stringify({}));
  await writeImageVersion(d, 'pinterest');
  await writeImageVersion(d, 'instagram-post');
  let r = await progress(d);
  assert.equal(statuses(r.json)[4], 'not started');
  assert.match(r.json.steps[3].detail, /2 of 8/);
  assert.equal(r.json.next.n, 4);
  await allImages(d);
  r = await progress(d);
  assert.equal(statuses(r.json)[4], 'done');
  assert.deepEqual([r.json.next.n, r.json.next.skill], [6, 'cirg-schedule-posts']);
});

test('image posts recorded: step 6 done, says what was posted where, next is the short video', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/draft/draft.json`, JSON.stringify({}));
  await allImages(d);
  record(d, 'pinterest', 'images', 1, [post('pinterest-pin', 'scheduled', { network: 'pinterest', type: 'pin', scheduledAt: '2026-12-20T10:00:00Z' })]);
  record(d, 'instagram-post', 'images', 1, [post('instagram-post', 'sent', { network: 'instagram' })]);
  const r = await progress(d);
  assert.equal(statuses(r.json)[6], 'done');
  assert.match(r.json.steps[5].detail, /Pinterest pin.*scheduled/);
  assert.match(r.json.steps[5].detail, /Instagram post.*sent/);
  assert.equal(r.json.next.n, 7);
  assert.equal(r.json.next.skill, 'cirg-create-short-videos');
});

test('only one of the two images posted: step 6 stays not started and next is posting', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/draft/draft.json`, JSON.stringify({}));
  await allImages(d);
  record(d, 'pinterest', 'images', 1, [post('pinterest-pin', 'scheduled')]);
  const r = await progress(d);
  assert.equal(statuses(r.json)[6], 'not started');
  assert.deepEqual([r.json.next.n, r.json.next.skill], [6, 'cirg-schedule-posts']);
  assert.match(r.json.steps[5].detail, /Instagram post.*not posted/);
});

test('an errored post does not count as posted', async () => {
  const d = workFolder();
  await allImages(d);
  record(d, 'pinterest', 'images', 1, [post('pinterest-pin', 'error')]);
  record(d, 'instagram-post', 'images', 1, [post('instagram-post', 'error')]);
  assert.equal(statuses((await progress(d)).json)[6], 'not started');
});

test('videos: made but not posted points at posting; posted marks 7 done; the full video is step 8 (YouTube Studio counts)', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/draft/draft.json`, JSON.stringify({}));
  await allImages(d);
  record(d, 'pinterest', 'images', 1, [post('p', 'sent')]);
  record(d, 'instagram-post', 'images', 1, [post('i', 'sent')]);
  await writeVideoVersion(d, 'reel');
  await writeVideoVersion(d, 'story');
  let r = await progress(d);
  assert.equal(statuses(r.json)[7], 'not started');
  assert.deepEqual([r.json.next.n, r.json.next.skill], [7, 'cirg-schedule-posts']);
  record(d, 'reel', 'videos', 1, [post('instagram-reel', 'sent')]);
  record(d, 'story', 'videos', 1, [post('instagram-story', 'scheduled')]);
  r = await progress(d);
  assert.equal(statuses(r.json)[7], 'done');
  assert.deepEqual([r.json.next.n, r.json.next.skill], [8, 'cirg-create-full-videos']);
  await writeVideoVersion(d, 'full');
  assert.equal((await progress(d)).json.next.skill, 'cirg-schedule-posts');
  record(d, 'full', 'videos', 1, [post('youtube-video', 'sent', { via: 'youtube-studio' })]);
  r = await progress(d);
  assert.equal(statuses(r.json)[8], 'done');
  assert.equal(r.json.next, null);
  assert.match(r.json.summary, /every step/i);
});

test('the article: live gives its link, not live and a site error are told apart', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/x.txt`, 'x');
  assert.deepEqual((await progress(d, { fetchFn: live })).json.article, { live: true, url: `https://www.cookitrealgood.com/${RECIPE}/` });
  assert.deepEqual((await progress(d, { fetchFn: notLive })).json.article, { live: false });
  const err = (await progress(d, { fetchFn: down })).json.article;
  assert.equal(err.live, undefined);
  assert.match(err.error, /503/);
});

test('a draft slug is used for the live check', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/draft/draft.json`, JSON.stringify({ slug: 'other-slug' }));
  let url = '';
  await progress(d, { fetchFn: async (u) => { url = u; return { ok: true, json: async () => [] }; } });
  assert.match(url, /slug=other-slug/);
});

test('without a found file Buffer is not read and the answer says how; no Buffer call is made', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/x.txt`, 'x');
  const r = await progress(d, { fetchFn: live });
  assert.equal(r.json.buffer.read, false);
  assert.match(r.json.buffer.note, /found file/i);
});

test('a found file with posts: those whose text holds the article link are listed, others are not', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/x.txt`, 'x');
  const link = `https://www.cookitrealgood.com/${RECIPE}/`;
  const file = 'projects/insights/buffer-found.json';
  write(d, file, JSON.stringify({ posts: [
    { id: 'b1', service: 'facebook', status: 'sent', sentAt: '2026-12-10T10:00:00Z', text: `Try it: ${link}` },
    { id: 'b2', service: 'instagram', status: 'scheduled', dueAt: '2026-12-22T10:00:00Z', text: `Link in bio ${link}` },
    { id: 'b3', service: 'facebook', status: 'sent', text: 'https://www.cookitrealgood.com/another-recipe/' },
  ] }));
  const r = await progress(d, { flags: { found: file }, fetchFn: live });
  assert.equal(r.json.buffer.read, true);
  assert.deepEqual(r.json.buffer.posts.map((p) => p.id), ['b1', 'b2']);
  assert.match(r.json.summary, /2 posts/);
});

test('found file but article not live: no link to match, it says so', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/x.txt`, 'x');
  write(d, 'f.json', JSON.stringify({ posts: [] }));
  const r = await progress(d, { flags: { found: 'f.json' }, fetchFn: notLive });
  assert.equal(r.json.buffer.read, true);
  assert.deepEqual(r.json.buffer.posts, []);
  assert.match(r.json.buffer.note, /not live/i);
});

test('read only: nothing is written and no log row is added', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/draft/draft.json`, JSON.stringify({}));
  const list = () => fs.readdirSync(d, { recursive: true }).sort().join('|');
  const before = list();
  await progress(d, { fetchFn: live });
  assert.equal(list(), before);
});

test('an unknown recipe is refused, a missing name too, and so is an unknown sub-command', async () => {
  const d = workFolder();
  await assert.rejects(() => progress(d, { recipe: 'nope' }), /no recipe nope/i);
  await assert.rejects(() => assistant({ args: ['progress'], flags: {}, cwd: d }), /Usage/);
  await assert.rejects(() => assistant({ args: ['bogus'], flags: {}, cwd: d }), /Usage: cirg assistant .*progress/);
});

void readJson;

test('drafts in Buffer that were never scheduled are not posted: step 6 stays not started, the draft shows, next is scheduling', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/draft/draft.json`, JSON.stringify({}));
  await allImages(d);
  record(d, 'pinterest', 'images', 1, [post('pinterest-pin', 'draft')]);
  record(d, 'instagram-post', 'images', 1, [post('instagram-post', 'draft')]);
  const r = await progress(d);
  assert.equal(statuses(r.json)[6], 'not started');
  assert.match(r.json.steps[5].detail, /Pinterest pin.*waiting as a draft/);
  assert.match(r.json.steps[5].detail, /0 of 2 posted/);
  assert.deepEqual([r.json.next.n, r.json.next.skill], [6, 'cirg-schedule-posts']);
});

test('a step with one of two outputs posted says how many are posted', async () => {
  const d = workFolder();
  await allImages(d);
  record(d, 'pinterest', 'images', 1, [post('pinterest-pin', 'scheduled')]);
  record(d, 'instagram-post', 'images', 1, [post('instagram-post', 'draft')]);
  const s = (await progress(d)).json.steps[5];
  assert.equal(s.status, 'not started');
  assert.match(s.detail, /1 of 2 posted/);
  assert.match(s.detail, /Instagram post.*waiting as a draft/);
});

test('a video step with every output only a draft is not done and next is scheduling it', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/draft/draft.json`, JSON.stringify({}));
  await allImages(d);
  record(d, 'pinterest', 'images', 1, [post('p', 'sent')]);
  record(d, 'instagram-post', 'images', 1, [post('i', 'sent')]);
  record(d, 'reel', 'videos', 1, [post('instagram-reel', 'draft')]);
  record(d, 'story', 'videos', 1, [post('instagram-story', 'draft')]);
  const r = await progress(d);
  assert.equal(statuses(r.json)[7], 'not started');
  assert.deepEqual([r.json.next.n, r.json.next.skill], [7, 'cirg-schedule-posts']);
});

const sentRecord = (d, sent) => write(d, `projects/${RECIPE}/draft/wordpress.json`, JSON.stringify({ postId: 101, recipeId: 202, ...(sent && { sent }) }));

test('step 5 is done once the record says images were set, and the detail names the empty spots', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/draft/draft.json`, JSON.stringify({}));
  await allImages(d);
  sentRecord(d, { at: '2026-12-17T09:00:00Z', empty: ['chopped garlic', 'bread in the basket'] });
  let r = await progress(d);
  assert.equal(statuses(r.json)[5], 'done');
  assert.match(r.json.steps[4].detail, /photo spots still empty: chopped garlic, bread in the basket/);
  assert.equal(r.json.next.n, 6);
  sentRecord(d, { at: '2026-12-17T09:00:00Z', empty: [] });
  r = await progress(d);
  assert.equal(statuses(r.json)[5], 'done');
  assert.doesNotMatch(r.json.steps[4].detail, /empty/);
});

test('a record with nothing sent leaves step 5 by hand, and it does not block the next step', async () => {
  const d = workFolder();
  write(d, `projects/${RECIPE}/draft/draft.json`, JSON.stringify({}));
  await allImages(d);
  sentRecord(d, null);
  const r = await progress(d);
  assert.equal(statuses(r.json)[5], 'by hand');
  assert.equal(r.json.next.n, 6);
});
