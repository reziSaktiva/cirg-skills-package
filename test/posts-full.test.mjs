// `cirg posts`: the full video as an unlisted YouTube long-video draft (#129, ADR 0030). Drives the public command with a
// small generated 16:9 full video. Buffer is never called. The first real post is a test (unlisted); when Buffer cannot take
// the video the editor uploads it in YouTube Studio and `record` notes that route.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import posts from '../src/commands/posts.mjs';
import { RECIPE, capture, workFolder, writeVideoVersion, writeFound, writeCaptions, foundOf, readJson, videoRel } from './posts-fixtures.mjs';

const FULL = { w: 320, h: 180, secs: 3, rate: 10 }; // 16:9, like the real 1920x1080 full video
const CAPTIONS = {
  'youtube-full': {
    title: 'Crispy Air Fryer Garlic Bread: The Full Recipe',
    text: 'Everything about air fryer garlic bread, from the butter to the last crunch.\nPrinted recipe on Cook It Real Good.',
  },
};

const plan = (d, flags = {}, extra = {}) => capture(() => posts({ args: ['plan', RECIPE], flags, cwd: d, ...extra }));
/** A work folder with a full video (version 1) and the found file. Captions are saved unless null. */
async function fullWith({ captions = CAPTIONS, found = foundOf(), version = 1 } = {}) {
  const d = workFolder();
  await writeVideoVersion(d, 'full', version, FULL);
  const flags = { found: writeFound(d, found) };
  if (captions) flags.captions = writeCaptions(d, captions);
  return { d, flags };
}
const youtubeFull = (r) => r.json.posts.find((p) => p.target === 'youtube-full');

test('the full video prints as an unlisted YouTube long-video draft with every value set', async () => {
  const { d, flags } = await fullWith();
  const r = await plan(d, flags);
  assert.equal(r.code, 0, r.printed);
  assert.equal(r.json.posts.length, 1, 'only the full video exists, so only its post is printed');
  const p = youtubeFull(r);
  assert.equal(p.network, 'youtube');
  assert.equal(p.type, 'regularVideo');
  assert.equal(p.output, 'full');
  assert.equal(p.version, 'v-1');
  assert.equal(p.channelId, 'youtube-1');
  assert.deepEqual(p.createPost, {
    channelId: 'youtube-1',
    text: CAPTIONS['youtube-full'].text,
    saveToDraft: true,
    metadata: { youtube: { title: CAPTIONS['youtube-full'].title, categoryId: '26', privacy: 'unlisted', madeForKids: false, type: 'regularVideo', isAiGenerated: false } },
  });
  assert.deepEqual(p.upload, { file: videoRel('full', 1).split(path.sep).join('/'), name: 'full.mp4', bytes: fs.statSync(path.join(d, videoRel('full', 1))).size });
  assert.match(p.summary, /unlisted/i);
  assert.match(p.summary, /Crispy Air Fryer Garlic Bread/);
  assert.match(p.record, /record air-fryer-garlic-bread --target=youtube-full --version=1 --channel=youtube-1 --file=full\.mp4/);
  assert.ok(!/shareNow|"mode"/.test(r.printed), 'never a post that goes out at once');
});

test('without a found file the plan names the full video and asks to read the account and channels', async () => {
  const d = workFolder();
  await writeVideoVersion(d, 'full', 1, FULL);
  await writeVideoVersion(d, 'full', 2, FULL);
  const r = await plan(d);
  assert.equal(r.code, 5, r.printed);
  assert.deepEqual(r.json.versions.map((v) => [v.output, v.version, v.targets]), [['full', 'v-2', ['youtube-full']]]);
  assert.match(r.json.read.join(' '), /list_channels/);
});

test('a title or description over the limit, or with < or >, and a missing channel or words are refused with the reason', async () => {
  const cases = [
    [{ 'youtube-full': { ...CAPTIONS['youtube-full'], title: 'x'.repeat(101) } }, undefined, /title is 101 characters and YouTube allows 100/],
    [{ 'youtube-full': { ...CAPTIONS['youtube-full'], text: 'x'.repeat(5001) } }, undefined, /description is 5001 characters and YouTube allows 5,000/],
    [{ 'youtube-full': { ...CAPTIONS['youtube-full'], title: 'Bread > butter' } }, undefined, /title has a ">"/],
    [{ 'youtube-full': { ...CAPTIONS['youtube-full'], text: 'Use <b>garlic</b>' } }, undefined, /description has a "<"/],
    [{ 'youtube-full': { text: 'No title.' } }, undefined, /no approved YouTube title/i],
    [{}, undefined, /no approved YouTube title/i],
    [CAPTIONS, foundOf(['instagram', 'facebook']), /no YouTube channel/i],
    [{ 'youtube-full': { ...CAPTIONS['youtube-full'], aiGenerated: 'yes' } }, undefined, /aiGenerated/],
  ];
  for (const [captions, found, reason] of cases) {
    const { d, flags } = await fullWith({ captions, found });
    const r = await plan(d, flags);
    assert.equal(r.code, 1, r.printed);
    assert.deepEqual(r.json.posts, []);
    assert.equal(r.json.refused.length, 1);
    assert.equal(r.json.refused[0].target, 'youtube-full');
    assert.match(r.json.refused[0].reason, reason);
  }
});

test('the AI-generated label is off unless the editor asked for it on the full video', async () => {
  const { d, flags } = await fullWith({ captions: { 'youtube-full': { ...CAPTIONS['youtube-full'], aiGenerated: true } } });
  const r = await plan(d, flags);
  assert.equal(youtubeFull(r).createPost.metadata.youtube.isAiGenerated, true);
  assert.match(youtubeFull(r).summary, /AI-generated/);
});

test('a full video over the upload limit is posted as full-upload.mp4 and the version stays as it was', async () => {
  const d = workFolder();
  await writeVideoVersion(d, 'full', 1, { w: 320, h: 180, secs: 4, rate: 15, noise: true });
  const version = path.join(d, videoRel('full', 1));
  const before = fs.readFileSync(version);
  const flags = { found: writeFound(d), captions: writeCaptions(d, CAPTIONS) };
  const r = await plan(d, flags, { limits: { uploadBytes: 800_000 } });
  assert.equal(r.code, 0, r.printed);
  const p = youtubeFull(r);
  assert.equal(p.upload.name, 'full-upload.mp4');
  assert.ok(p.upload.bytes <= 800_000 * 0.95);
  assert.ok(fs.existsSync(path.join(d, path.dirname(videoRel('full', 1)), 'full-upload.mp4')));
  assert.ok(fs.readFileSync(version).equals(before), 'the finished version is unchanged');
  assert.match(p.record, /--file=full-upload\.mp4/);
});

test('--outputs=full plans only the full video when the recipe also has a reel', async () => {
  const { d, flags } = await fullWith();
  await writeVideoVersion(d, 'reel', 1);
  const r = await plan(d, { ...flags, outputs: 'full' });
  assert.equal(r.code, 0, r.printed);
  assert.deepEqual(r.json.posts.map((p) => p.target), ['youtube-full']);
});

const record = (d, flags) => capture(() => posts({ args: ['record', RECIPE], flags, cwd: d, now: new Date('2026-12-17T10:00:00Z') }));
const bufferJson = (d, v = 1) => readJson(d, path.dirname(videoRel('full', v)), 'buffer.json');

test('record notes a full video created in Buffer, with the post ID Buffer returned', async () => {
  const { d } = await fullWith();
  const r = await record(d, { target: 'youtube-full', 'post-id': 'yt-1', channel: 'youtube-1', notes: 'Unlisted test through Buffer.' });
  assert.equal(r.code, 0, r.printed);
  assert.deepEqual(bufferJson(d).posts.map((p) => [p.postId, p.target, p.network, p.type, p.via, p.status, p.file]), [['yt-1', 'youtube-full', 'youtube', 'regularVideo', 'buffer', 'draft', 'full.mp4']]);
});

test('record notes a full video the editor uploaded in YouTube Studio, with no Buffer post ID or channel', async () => {
  const { d } = await fullWith();
  const r = await record(d, { target: 'youtube-full', via: 'youtube-studio', notes: 'Buffer could not take the 16:9 video; uploaded unlisted in YouTube Studio.' });
  assert.equal(r.code, 0, r.printed);
  const [p] = bufferJson(d).posts;
  assert.equal(p.via, 'youtube-studio');
  assert.equal(p.target, 'youtube-full');
  assert.equal(p.status, 'sent', 'it is on YouTube, not a Buffer draft');
  assert.equal(p.channelId, null);
  assert.match(p.postId, /^youtube-studio-/);
  assert.match(p.notes, /Buffer could not take/);
  assert.equal(p.createdAt, '2026-12-17T10:00:00.000Z');

  // A second note for the same version is a second entry, not an overwrite.
  await record(d, { target: 'youtube-full', via: 'youtube-studio', 'post-id': 'https://youtu.be/abc', notes: 'Made public.', status: 'sent' });
  assert.equal(bufferJson(d).posts.length, 2);
  assert.equal(bufferJson(d).posts[1].postId, 'https://youtu.be/abc');
});

test('record still needs the post ID and channel when the full video went through Buffer', async () => {
  const { d } = await fullWith();
  await assert.rejects(() => record(d, { target: 'youtube-full' }), /--post-id/);
  await assert.rejects(() => record(d, { target: 'youtube-full', 'post-id': 'yt-1' }), /--channel/);
});
