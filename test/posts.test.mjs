// `cirg posts`: the first post end to end (#123). Drives the public command in a temporary work folder with small generated
// outputs and found files. Buffer is never called: the agent reads and writes Buffer, the CLI only decides (ADR 0027, 0030).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import posts from '../src/commands/posts.mjs';
import { RECIPE, capture, reelFolder, workFolder, writeVideoVersion, writeFound, writeCaptions, foundOf, channel, readJson, FOUND_REL } from './posts-fixtures.mjs';

// This file is about the Instagram Reel. The reel also has other targets (test/posts-networks.test.mjs), so a finished plan
// is narrowed to this one: its posts, its refusals, and an exit code that follows them.
const plan = async (d, flags = {}, extra = {}) => {
  const r = await capture(() => posts({ args: ['plan', RECIPE], flags, cwd: d, ...extra }));
  if (r.json?.step === 'post') {
    r.json.posts = r.json.posts.filter((p) => p.target === 'instagram-reel');
    r.json.refused = r.json.refused.filter((x) => x.target === 'instagram-reel');
    r.code = r.json.refused.length ? 1 : 0;
  }
  return r;
};

test('without a found file: names the newest version it will post and what to read, exit 5', async () => {
  const d = await reelFolder();
  await writeVideoVersion(d, 'reel', 2);
  const r = await plan(d);
  assert.equal(r.code, 5);
  assert.equal(r.json.step, 'read');
  assert.equal(r.json.via, 'buffer-mcp');
  assert.deepEqual(r.json.versions.map((v) => [v.output, v.version, v.file]), [['reel', 'v-2', `output/${RECIPE}/videos/reel/v-2/reel.mp4`]]);
  assert.equal(r.json.foundFile, `projects/${RECIPE}/posts/buffer-found.json`);
  assert.match(r.json.read.join(' '), /get_account/);
  assert.match(r.json.read.join(' '), /list_channels/);
  assert.ok('channels' in r.json.format);
  assert.equal(fs.existsSync(path.join(d, FOUND_REL)), false, 'nothing is written by the first run');
});

test('a version the editor names is the one it posts', async () => {
  const d = await reelFolder();
  await writeVideoVersion(d, 'reel', 2);
  const r = await plan(d, { versions: 'reel:1' });
  assert.equal(r.json.versions[0].version, 'v-1');
  await assert.rejects(() => plan(d, { versions: 'reel:7' }), /v-7/);
});

test('a recipe with nothing finished to post is refused with the reason', async () => {
  const d = workFolder();
  await assert.rejects(() => plan(d), /no finished reel/i);
});

const withFiles = async ({ found = foundOf(), captions } = {}) => {
  const d = await reelFolder();
  const f = writeFound(d, found);
  const c = captions === null ? undefined : writeCaptions(d, captions);
  return { d, flags: { found: f, ...(c ? { captions: c } : {}) } };
};

test('with the found file and approved captions: prints one draft Instagram Reel with every value, never "share now"', async () => {
  const { d, flags } = await withFiles({ captions: { 'instagram-reel': { text: 'Crispy garlic bread in 8 minutes.\nSave this for dinner tonight!' } } });
  const r = await plan(d, flags);
  assert.equal(r.code, 0);
  assert.equal(r.json.step, 'post');
  assert.equal(r.json.posts.length, 1);
  const [p] = r.json.posts;
  assert.equal(p.target, 'instagram-reel');
  assert.equal(p.channelId, 'instagram-1');
  assert.equal(p.version, 'v-1');
  assert.deepEqual(p.upload.file, `output/${RECIPE}/videos/reel/v-1/reel.mp4`);
  assert.ok(p.upload.bytes > 0);
  assert.deepEqual(p.createPost, {
    channelId: 'instagram-1',
    text: 'Crispy garlic bread in 8 minutes.\nSave this for dinner tonight!',
    saveToDraft: true,
    metadata: { instagram: { type: 'reel', shouldShareToFeed: true, isAiGenerated: false } },
  });
  assert.match(p.record, /record air-fryer-garlic-bread --target=instagram-reel --version=1 --channel=instagram-1 --file=reel\.mp4/);
  assert.doesNotMatch(r.printed, /shareNow|"mode"|customScheduled|addToQueue/);
  assert.deepEqual(r.json.refused, []);
});

test('a found file with extra keys and other channels is fine; the Instagram channel is picked by network', async () => {
  const found = foundOf(['facebook', 'instagram', 'tiktok'], { somethingNew: { a: 1 } });
  found.channels[1].extra = true;
  const { d, flags } = await withFiles({ found });
  const r = await plan(d, flags);
  assert.equal(r.code, 0);
  assert.equal(r.json.posts[0].channelId, 'instagram-1');
});

test('refused with the reason: a caption over Instagram\'s limit (a line break and an emoji count as 2)', async () => {
  const fits = 'a'.repeat(2200);
  const ok = await withFiles({ captions: { 'instagram-reel': { text: fits } } });
  assert.equal((await plan(ok.d, ok.flags)).code, 0, '2,200 characters is allowed');
  for (const text of ['a'.repeat(2201), `${'a'.repeat(2198)}\nb`, `${'a'.repeat(2199)}🍞`]) {
    const { d, flags } = await withFiles({ captions: { 'instagram-reel': { text } } });
    const r = await plan(d, flags);
    assert.equal(r.code, 1, JSON.stringify(text.slice(-4)));
    assert.deepEqual(r.json.posts, []);
    assert.match(r.json.refused[0].reason, /caption is 22\d\d characters and Instagram allows 2,200/);
  }
});

test('refused with the reason: no Instagram channel in the found file, or more than one', async () => {
  const none = await withFiles({ found: foundOf(['facebook', 'tiktok']) });
  const r = await plan(none.d, none.flags);
  assert.equal(r.code, 1);
  assert.match(r.json.refused[0].reason, /no Instagram channel in the found file/i);
  assert.equal(r.json.refused[0].target, 'instagram-reel');

  const two = foundOf(['instagram']);
  two.channels.push(channel('instagram', 'instagram-2'));
  const many = await withFiles({ found: two });
  const m = await plan(many.d, many.flags);
  assert.equal(m.code, 1);
  assert.match(m.json.refused[0].reason, /2 Instagram channels/);
});

test('refused with the reason: no captions file, no caption for the target, an empty caption', async () => {
  const none = await withFiles({ captions: null });
  await assert.rejects(() => plan(none.d, none.flags), /no captions file/i);
  for (const captions of [{ 'tiktok': { text: 'x' } }, { 'instagram-reel': { text: '  ' } }]) {
    const { d, flags } = await withFiles({ captions });
    const r = await plan(d, flags);
    assert.equal(r.code, 1);
    assert.match(r.json.refused[0].reason, /no approved Instagram caption/i);
  }
});

test('refused with the reason: a found file that is missing or has no channels', async () => {
  const d = await reelFolder();
  writeCaptions(d);
  await assert.rejects(() => plan(d, { found: true }), /--found needs the path/);
  await assert.rejects(() => plan(d, { found: 'nope.json' }), /does not exist/);
  const f = writeFound(d, { account: {} });
  await assert.rejects(() => plan(d, { found: f }), /no "channels" list/);
});

test('a file over the upload limit is refused plainly (the upload copy for big videos is a later step)', async () => {
  const { d, flags } = await withFiles();
  const r = await plan(d, flags, { limits: { uploadBytes: 100 } });
  assert.equal(r.code, 1);
  assert.deepEqual(r.json.posts, []);
  assert.match(r.json.refused[0].reason, /Buffer takes \d+ MB or less/);
  assert.match(r.json.refused[0].reason, /upload copy/);
});

const record = (d, flags, recipe = RECIPE) => capture(() => posts({ args: ['record', recipe], flags, cwd: d }));
const REC = { target: 'instagram-reel', channel: 'instagram-1', 'post-id': 'post-111', status: 'draft', file: 'reel.mp4' };

test('record writes buffer.json beside the version with post ID, channel and status', async () => {
  const d = await reelFolder();
  const r = await record(d, REC);
  assert.equal(r.code, 0);
  const rec = readJson(d, 'output', RECIPE, 'videos', 'reel', 'v-1', 'buffer.json');
  assert.equal(rec.posts.length, 1);
  const p = rec.posts[0];
  assert.deepEqual({ ...p, createdAt: typeof p.createdAt }, {
    postId: 'post-111', target: 'instagram-reel', channelId: 'instagram-1', network: 'instagram', type: 'reel', status: 'draft',
    scheduledAt: null, via: 'buffer', file: 'reel.mp4', notes: null, createdAt: 'string',
  });
  assert.equal(r.json.recorded.postId, 'post-111');
});

test('record: the same post ID updates its entry; another post is added; the version file is untouched', async () => {
  const d = await reelFolder();
  const before = fs.readFileSync(path.join(d, `output/${RECIPE}/videos/reel/v-1/reel.mp4`));
  await record(d, REC);
  await record(d, { ...REC, status: 'scheduled', 'scheduled-at': '2026-12-20T17:00:00-05:00', notes: 'Queued by the editor.' });
  await record(d, { ...REC, 'post-id': 'post-222', channel: 'instagram-2' });
  const rec = readJson(d, 'output', RECIPE, 'videos', 'reel', 'v-1', 'buffer.json');
  assert.deepEqual(rec.posts.map((p) => [p.postId, p.status]), [['post-111', 'scheduled'], ['post-222', 'draft']]);
  assert.equal(rec.posts[0].scheduledAt, '2026-12-20T17:00:00-05:00');
  assert.equal(rec.posts[0].notes, 'Queued by the editor.');
  assert.deepEqual(fs.readFileSync(path.join(d, `output/${RECIPE}/videos/reel/v-1/reel.mp4`)), before);
});

test('record: goes into the named version; refuses what is incomplete or unknown', async () => {
  const d = await reelFolder();
  await writeVideoVersion(d, 'reel', 2);
  await record(d, { ...REC, version: '1' });
  assert.ok(fs.existsSync(path.join(d, 'output', RECIPE, 'videos', 'reel', 'v-1', 'buffer.json')));
  assert.equal(fs.existsSync(path.join(d, 'output', RECIPE, 'videos', 'reel', 'v-2', 'buffer.json')), false);
  await record(d, REC);
  assert.ok(fs.existsSync(path.join(d, 'output', RECIPE, 'videos', 'reel', 'v-2', 'buffer.json')), 'newest by default');
  await assert.rejects(() => record(d, { ...REC, status: 'published' }), /status/);
  await assert.rejects(() => record(d, { ...REC, target: 'myspace' }), /target/);
  await assert.rejects(() => record(d, { ...REC, 'post-id': undefined }), /--post-id/);
  await assert.rejects(() => record(d, { ...REC, channel: undefined }), /--channel/);
  await assert.rejects(() => record(d, { ...REC, via: 'carrier-pigeon' }), /--via/);
  await assert.rejects(() => record(d, REC, 'no-such-recipe'), /no finished reel/i);
});

test('an unknown subcommand lists the ones there are', async () => {
  await assert.rejects(() => posts({ args: ['frobnicate'], flags: {}, cwd: workFolder() }), /plan \| record/);
  await assert.rejects(() => posts({ args: ['../cli'], flags: {}, cwd: workFolder() }), /Usage: cirg posts/);
});

test('the cirg command knows posts: the help lists it and init adds the npm script', async () => {
  const { run } = await import('../src/cli.mjs');
  const { CIRG_SCRIPTS } = await import('../src/commands/init.mjs');
  assert.equal(CIRG_SCRIPTS['cirg:posts'], 'cirg posts');
  const write = process.stdout.write.bind(process.stdout);
  let printed = '';
  process.stdout.write = (s) => { printed += s; return true; };
  try { assert.equal(await run(['help']), 0); } finally { process.stdout.write = write; }
  assert.match(printed, /cirg posts plan <recipe>/);
});

test('the skill points at reference files that exist', async () => {
  const { readLf } = await import('./posts-fixtures.mjs');
  const dir = path.join(import.meta.dirname, '..', 'skills', 'cirg-schedule-posts');
  const skill = readLf(dir, 'SKILL.md');
  const refs = [...skill.matchAll(/`(references\/[\w-]+\.md)`/g)].map((m) => m[1]);
  assert.ok(refs.includes('references/formats.md') && refs.includes('references/instagram-reel.md'));
  for (const r of refs) assert.ok(fs.existsSync(path.join(dir, r)), r);
  for (const h of ['## Step 1. Sign in and confirm', '## Posting', '### Pick the versions', '### Run cirg posts', '### Record the posts', '### What to tell the editor']) assert.ok(skill.includes(h), h);
});
