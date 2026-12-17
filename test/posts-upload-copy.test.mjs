// `cirg posts`: upload copies for videos over Buffer's limit (#124, ADR 0030). Drives the public command with a small
// generated video and a lowered limit, so no test needs a 100 MB file. Buffer is never called.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import posts from '../src/commands/posts.mjs';
import { probe, runFfmpeg } from '../src/video/ffmpeg.mjs';
import { RECIPE, capture, workFolder, writeVideoVersion, writeFound, writeCaptions, videoRel } from './posts-fixtures.mjs';

// A 4 s clip of random pixels: about 1.2 MB, which does not shrink by itself, so a lowered limit makes it "too big".
const BIG = { secs: 4, rate: 15, noise: true };
const LIMIT = 800_000;

// Every network of the reel needs its approved words (#125), so the upload copy is what each post uses.
const CAPTIONS = {
  'instagram-reel': { text: 'Crispy garlic bread in 8 minutes.' },
  tiktok: { text: 'Garlic bread that crunches.' },
  'youtube-short': { title: 'Crispy Air Fryer Garlic Bread', text: 'Golden, buttery garlic bread.' },
  'facebook-reel': { text: 'Garlic bread in 8 minutes.' },
  'instagram-story': {}, 'facebook-story': {},
};

const setup = async (name = 'reel', opts = BIG) => {
  const d = workFolder();
  await writeVideoVersion(d, name, 1, opts);
  const flags = { found: writeFound(d), captions: writeCaptions(d, CAPTIONS) };
  return { d, flags, version: path.join(d, videoRel(name, 1)) };
};
// The reel also has other targets (test/posts-networks.test.mjs), so a finished plan is narrowed to the Instagram Reel:
// its posts, its refusals, and an exit code that follows them.
const plan = async (d, flags, limits) => {
  const r = await capture(() => posts({ args: ['plan', RECIPE], flags, cwd: d, limits }));
  if (r.json?.step === 'post') {
    r.json.posts = r.json.posts.filter((p) => p.target === 'instagram-reel');
    r.json.refused = r.json.refused.filter((x) => x.target === 'instagram-reel');
    r.code = r.json.refused.length ? 1 : 0;
  }
  return r;
};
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
