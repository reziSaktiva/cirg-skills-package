// `cirg posts`: upload copies for videos over Buffer's limit (#124, ADR 0030). Drives the public command with a small
// generated video and a lowered limit, so no test needs a 100 MB file. Buffer is never called.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import posts from '../src/commands/posts.mjs';
import { probe, runFfmpeg } from '../src/video/ffmpeg.mjs';
import { RECIPE, capture, onlyTarget, workFolder, writeVideoVersion, writeFound, writeCaptions, videoRel } from './posts-fixtures.mjs';

// A 4 s clip of random pixels: about 1.2 MB, which does not shrink by itself, so a lowered limit makes it "too big".
const BIG = { secs: 4, rate: 15, noise: true };
const LIMIT = 800_000;

const setup = async (name = 'reel', opts = BIG) => {
  const d = workFolder();
  await writeVideoVersion(d, name, 1, opts);
  const flags = { found: writeFound(d), captions: writeCaptions(d) };
  return { d, flags, version: path.join(d, videoRel(name, 1)) };
};
// The reel also has other targets (test/posts-networks.test.mjs), so a finished plan is read as the Instagram Reel's alone.
const plan = async (d, flags, limits) => onlyTarget(await capture(() => posts({ args: ['plan', RECIPE], flags, cwd: d, limits })), 'instagram-reel');
const sha = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const audioKbps = async (file) => Number((await runFfmpeg(['-i', file])).stderr.match(/Audio:.*?(\d+) kb\/s/)?.[1]);

test('a video over the limit gets an upload copy of 95% of the limit or less with 128 kbps audio, and the post uses the copy', async () => {
  const { d, flags, version } = await setup();
  assert.ok(fs.statSync(version).size > LIMIT, 'the test video is over the lowered limit');
  const r = await plan(d, flags, { uploadBytes: LIMIT });
  assert.equal(r.code, 0, r.printed);
  const [p] = r.json.posts;
  const copyRel = `output/${RECIPE}/videos/reel/v-1/reel-upload.mp4`;
  assert.equal(p.upload.file, copyRel);
  assert.equal(p.upload.name, 'reel-upload.mp4');
  const copy = path.join(d, copyRel);
  assert.equal(p.upload.bytes, fs.statSync(copy).size);
  assert.ok(p.upload.bytes <= LIMIT * 0.95, `copy is ${p.upload.bytes} bytes`);
  // ffmpeg reports the stream's measured average, a little under the 128 kbps it was asked for on a clip this short.
  const kbps = await audioKbps(copy);
  assert.ok(kbps >= 120 && kbps <= 130, `audio is ${kbps} kbps`);
  const info = await probe(copy);
  assert.ok(Math.abs(info.duration - 4) < 0.3);
  assert.match(p.record, /--file=reel-upload\.mp4/);
  assert.match(p.notes.join(' '), /smaller copy/);
});

test('a video at or under the limit is posted as is, with no copy', async () => {
  const { d, flags, version } = await setup('reel', { secs: 2 });
  const r = await plan(d, flags);
  assert.equal(r.code, 0);
  assert.equal(r.json.posts[0].upload.file, `output/${RECIPE}/videos/reel/v-1/reel.mp4`);
  assert.equal(r.json.posts[0].notes, undefined);
  assert.deepEqual(fs.readdirSync(path.dirname(version)), ['reel.mp4']);
});

test('the version file is byte-for-byte unchanged and a second run reuses the copy', async () => {
  const { d, flags, version } = await setup();
  const before = sha(version);
  const first = await plan(d, flags, { uploadBytes: LIMIT });
  const copy = path.join(d, first.json.posts[0].upload.file);
  const copyBefore = { sha: sha(copy), mtime: fs.statSync(copy).mtimeMs };
  const second = await plan(d, flags, { uploadBytes: LIMIT });
  assert.equal(second.code, 0);
  assert.equal(sha(version), before);
  assert.equal(sha(copy), copyBefore.sha);
  assert.equal(fs.statSync(copy).mtimeMs, copyBefore.mtime, 'the copy was not rewritten');
  assert.deepEqual(second.json.posts[0].upload, first.json.posts[0].upload);
  assert.match(second.json.posts[0].notes.join(' '), /already/);
  assert.deepEqual(fs.readdirSync(path.dirname(version)).sort(), ['reel-upload.mp4', 'reel.mp4']);
});

test('a video whose copy cannot fit stops with a plain reason and no post', async () => {
  const { d, flags, version } = await setup();
  const before = sha(version);
  // Under the size of its own 128 kbps audio track (4 s is about 64 KB).
  const r = await plan(d, flags, { uploadBytes: 50_000 });
  assert.equal(r.code, 1);
  assert.deepEqual(r.json.posts, []);
  assert.match(r.json.refused[0].reason, /reel is \d+(\.\d+)? MB/);
  assert.match(r.json.refused[0].reason, /even a smaller copy/i);
  assert.equal(sha(version), before);
  assert.deepEqual(fs.readdirSync(path.dirname(version)), ['reel.mp4'], 'no half-made copy is left behind');
});

test('no copy is made, or left behind, when nothing is going to be posted: a refusal or a duplicate warning', async () => {
  const { d, flags, version } = await setup();
  const folder = () => fs.readdirSync(path.dirname(version));
  // Every reel target refuses: no approved words.
  const none = await capture(() => posts({ args: ['plan', RECIPE], flags: { ...flags, captions: writeCaptions(d, {}) }, cwd: d, limits: { uploadBytes: LIMIT } }));
  assert.equal(none.code, 1);
  assert.deepEqual(folder(), ['reel.mp4']);
  // The Instagram Reel was posted already, the rest still has no words: a warning and refusals only.
  await capture(() => posts({ args: ['record', RECIPE], flags: { target: 'instagram-reel', channel: 'instagram-1', 'post-id': 'p-1', status: 'draft' }, cwd: d }));
  const again = await capture(() => posts({ args: ['plan', RECIPE], flags: { found: flags.found, captions: writeCaptions(d, { 'instagram-reel': { text: 'Crispy garlic bread.' } }) }, cwd: d, limits: { uploadBytes: LIMIT } }));
  assert.equal(again.json.needsYes.length, 1);
  assert.deepEqual(again.json.posts, []);
  assert.deepEqual(fs.readdirSync(path.dirname(version)).filter((f) => f !== 'buffer.json'), ['reel.mp4'], 'still no copy');
  // A post that goes ahead gets its copy.
  const go = await capture(() => posts({ args: ['plan', RECIPE], flags: { ...flags, again: 'instagram-reel' }, cwd: d, limits: { uploadBytes: LIMIT } }));
  assert.equal(go.json.posts.length, 1, go.printed);
  assert.ok(folder().includes('reel-upload.mp4'));
});

test('a video with no sound gets a copy with no sound', async () => {
  const { d, flags } = await setup('reel', { ...BIG, audio: false });
  const r = await plan(d, flags, { uploadBytes: LIMIT });
  assert.equal(r.code, 0, r.printed);
  const info = await probe(path.join(d, r.json.posts[0].upload.file));
  assert.equal(info.hasAudio, false);
});

test('a copy that is already there but too big is made again', async () => {
  const { d, flags, version } = await setup();
  const stale = path.join(path.dirname(version), 'reel-upload.mp4');
  fs.copyFileSync(version, stale);
  const r = await plan(d, flags, { uploadBytes: LIMIT });
  assert.equal(r.code, 0, r.printed);
  assert.ok(fs.statSync(stale).size <= LIMIT * 0.95);
});
