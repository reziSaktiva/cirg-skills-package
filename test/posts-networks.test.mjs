// `cirg posts`: the reel and the story to every network (#125). Drives the public command in a temporary work folder with
// small generated outputs and found files; Buffer is never called (ADR 0027, 0030). Targets: instagram-reel, tiktok,
// youtube-short, facebook-reel for the reel; instagram-story and facebook-story for the story.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import posts from '../src/commands/posts.mjs';
import { RECIPE, capture, workFolder, writeVideoVersion, writeFound, writeCaptions, foundOf, videoRel } from './posts-fixtures.mjs';

const plan = (d, flags = {}, extra = {}) => capture(() => posts({ args: ['plan', RECIPE], flags, cwd: d, ...extra }));

const CAPTIONS = {
  'instagram-reel': { text: 'Crispy garlic bread in 8 minutes.' },
  tiktok: { text: 'Garlic bread that crunches. Save it for tonight.' },
  'youtube-short': { title: 'Crispy Air Fryer Garlic Bread in 8 Minutes', text: 'Golden, buttery garlic bread from the air fryer.\nFull recipe on Cook It Real Good.' },
  'facebook-reel': { text: 'Garlic bread in 8 minutes, no oven needed.' },
};

/** The cut plan a version keeps in its assets folder: segments in clip time (seconds), the first one is the hero. */
const writeCutPlan = (d, name, v, segments) => {
  const file = path.join(d, path.dirname(videoRel(name, v)), 'assets', 'cut-plan.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ outputs: { [name]: { segments } } }, null, 2));
};
const HERO = [{ angle: 'side', file: 'a.mov', subject: 'finished plate', start: 10, end: 14 }, { angle: 'top', file: 'b.mov', subject: 'butter', start: 0, end: 3 }];

/** A work folder with a reel (and its cut plan), the found file with every channel and the given captions. */
async function reelWith({ captions = CAPTIONS, found = foundOf(), secs, plan: segments = HERO } = {}) {
  const d = workFolder();
  await writeVideoVersion(d, 'reel', 1, secs ? { secs, rate: 5 } : undefined);
  if (segments) writeCutPlan(d, 'reel', 1, segments);
  return { d, flags: { found: writeFound(d, found), captions: writeCaptions(d, captions) } };
}
/** Plans a reel folder made with `reelWith(opts)`. */
const planFor = async (opts, extra) => { const { d, flags } = await reelWith(opts); return plan(d, flags, extra); };
const byTarget = (r, id) => r.json.posts.find((p) => p.target === id);

test('reel: a TikTok draft with the approved caption, a hero-frame cover and the AI label off', async () => {
  const { d, flags } = await reelWith();
  const r = await plan(d, flags);
  assert.equal(r.code, 0, r.printed);
  const p = byTarget(r, 'tiktok');
  assert.equal(p.network, 'tiktok');
  assert.equal(p.channelId, 'tiktok-1');
  assert.deepEqual(p.createPost, {
    channelId: 'tiktok-1',
    text: 'Garlic bread that crunches. Save it for tonight.',
    saveToDraft: true,
    metadata: { tiktok: { isAiGenerated: false } },
    assets: { videos: [{ metadata: { thumbnailOffset: 2000 } }] },
  });
});

test('reel: the Instagram Reel also takes the hero-frame cover; a version without a cut plan gets no cover anywhere', async () => {
  const { d, flags } = await reelWith();
  const r = await plan(d, flags);
  assert.deepEqual(byTarget(r, 'instagram-reel').createPost.assets, { videos: [{ metadata: { thumbnailOffset: 2000 } }] });

  const old = await reelWith({ plan: null });
  const o = await plan(old.d, old.flags);
  assert.equal(o.code, 0, o.printed);
  for (const p of o.json.posts) assert.ok(!('assets' in p.createPost), `${p.target} has no cover frame`);
  assert.ok(o.json.posts.length >= 2);
});

test('reel: the cover is the middle of the first segment, whatever its place in the clip', async () => {
  const { d, flags } = await reelWith({ plan: [{ start: 3.2, end: 4.4 }, { start: 0, end: 9 }] });
  const r = await plan(d, flags);
  assert.equal(byTarget(r, 'tiktok').createPost.assets.videos[0].metadata.thumbnailOffset, 600);
  const bad = await reelWith({ plan: [{ start: 5, end: 5 }] });
  assert.ok(!('assets' in byTarget(await plan(bad.d, bad.flags), 'tiktok').createPost), 'an empty first segment gives no cover');
});

test('the AI-generated label is off by default, on for the post the editor asked for, and only where Buffer has it', async () => {
  const flagOf = (p, net) => p.createPost.metadata[net]?.isAiGenerated;
  const off = await planFor();
  for (const [id, net] of [['instagram-reel', 'instagram'], ['tiktok', 'tiktok']]) assert.equal(flagOf(byTarget(off, id), net), false, id);

  const asked = await reelWith({ captions: { ...CAPTIONS, tiktok: { ...CAPTIONS.tiktok, aiGenerated: true }, 'facebook-reel': { ...CAPTIONS['facebook-reel'], aiGenerated: true } } });
  const on = await plan(asked.d, asked.flags);
  assert.equal(on.code, 0, on.printed);
  assert.equal(flagOf(byTarget(on, 'tiktok'), 'tiktok'), true);
  assert.equal(flagOf(byTarget(on, 'instagram-reel'), 'instagram'), false, 'only the post that was asked for');
  assert.equal(flagOf(byTarget(on, 'youtube-short'), 'youtube'), false);
  const fb = byTarget(on, 'facebook-reel');
  assert.deepEqual(fb.createPost.metadata, { facebook: { type: 'reel' } }, 'Facebook has no AI label to set');
  assert.match(fb.summary, /asked for the AI-generated label, but Facebook has none/);

  const yt = await planFor({ captions: { ...CAPTIONS, 'youtube-short': { ...CAPTIONS['youtube-short'], aiGenerated: true }, 'instagram-reel': { ...CAPTIONS['instagram-reel'], aiGenerated: true } } });
  assert.equal(flagOf(byTarget(yt, 'youtube-short'), 'youtube'), true);
  assert.equal(flagOf(byTarget(yt, 'instagram-reel'), 'instagram'), true);

  const maybe = await reelWith({ captions: { ...CAPTIONS, tiktok: { ...CAPTIONS.tiktok, aiGenerated: 'yes' } } });
  const m = await plan(maybe.d, maybe.flags);
  assert.equal(m.code, 1);
  assert.match(m.json.refused[0].reason, /aiGenerated.*true or false/);
});

test('reel: a YouTube Short draft with the title, description, Howto & Style, public, not made for kids and no cover', async () => {
  const { d, flags } = await reelWith();
  const r = await plan(d, flags);
  const p = byTarget(r, 'youtube-short');
  assert.equal(p.network, 'youtube');
  assert.equal(p.type, 'short');
  assert.deepEqual(p.createPost, {
    channelId: 'youtube-1',
    text: 'Golden, buttery garlic bread from the air fryer.\nFull recipe on Cook It Real Good.',
    saveToDraft: true,
    metadata: { youtube: { title: 'Crispy Air Fryer Garlic Bread in 8 Minutes', categoryId: '26', privacy: 'public', madeForKids: false, type: 'short', isAiGenerated: false } },
  });
});

test('refused: YouTube title over 100 characters or description over 5,000; both are fine at the limit', async () => {
  const run = async (title, text) => planFor({ captions: { ...CAPTIONS, 'youtube-short': { title, text } } });
  const fits = await run('t'.repeat(100), 'd'.repeat(5000));
  assert.equal(fits.code, 0, fits.printed);
  const longTitle = await run('t'.repeat(101), 'd');
  assert.equal(longTitle.code, 1);
  assert.match(longTitle.json.refused[0].reason, /YouTube title is 101 characters and YouTube allows 100/);
  const longText = await run('t', 'd'.repeat(5001));
  assert.match(longText.json.refused[0].reason, /YouTube description is 5001 characters and YouTube allows 5,000/);
});

test('refused: "<" or ">" in the YouTube title or description, and nowhere else', async () => {
  const run = async (youtube, others = {}) => planFor({ captions: { ...CAPTIONS, ...others, 'youtube-short': youtube } });
  const inTitle = await run({ title: 'Garlic bread <3', text: 'ok' });
  assert.equal(inTitle.code, 1);
  assert.match(inTitle.json.refused[0].reason, /title has a "<"/);
  const inText = await run({ title: 'ok', text: 'Ready in 8 min > the oven' });
  assert.match(inText.json.refused[0].reason, /description has a ">"/);
  const elsewhere = await run({ title: 'ok', text: 'ok' }, { tiktok: { text: 'Garlic bread <3' } });
  assert.equal(elsewhere.code, 0, 'TikTok allows them');
});

test('refused: a missing YouTube title or description', async () => {
  const run = async (youtube) => planFor({ captions: { ...CAPTIONS, 'youtube-short': youtube } });
  assert.match((await run({ text: 'only a description' })).json.refused[0].reason, /no approved YouTube title/);
  assert.match((await run({ title: 'only a title' })).json.refused[0].reason, /no approved YouTube description/);
});

test('reel: a Facebook Reel draft with the caption and no cover frame', async () => {
  const r = await planFor();
  const p = byTarget(r, 'facebook-reel');
  assert.equal(p.network, 'facebook');
  assert.equal(p.type, 'reel');
  assert.deepEqual(p.createPost, {
    channelId: 'facebook-1',
    text: 'Garlic bread in 8 minutes, no oven needed.',
    saveToDraft: true,
    metadata: { facebook: { type: 'reel' } },
  });
});

test('a reel over 90 seconds gives no Facebook Reel and a note saying why; the other networks still get theirs', async () => {
  const long = await planFor({ secs: 91 });
  assert.equal(long.code, 0, long.printed);
  assert.equal(byTarget(long, 'facebook-reel'), undefined);
  assert.deepEqual(long.json.skipped.map((s) => s.target), ['facebook-reel']);
  assert.match(long.json.skipped[0].note, /91 seconds.*Facebook Reels are 90 seconds or less/);
  assert.deepEqual(long.json.posts.map((p) => p.target).sort(), ['instagram-reel', 'tiktok', 'youtube-short']);

  const exact = await planFor({ secs: 90 });
  assert.ok(byTarget(exact, 'facebook-reel'), '90 seconds is allowed');
});

test('a reel over 90 seconds needs no Facebook caption or channel', async () => {
  const { 'facebook-reel': _, ...without } = CAPTIONS;
  const long = await planFor({ secs: 91, captions: without, found: foundOf(['instagram', 'tiktok', 'youtube']) });
  assert.equal(long.code, 0, long.printed);
});

test('refused: a Facebook caption over 5,000 characters, a missing caption, a missing channel', async () => {
  assert.equal((await planFor({ captions: { ...CAPTIONS, 'facebook-reel': { text: 'a'.repeat(5000) } } })).code, 0);
  const long = await planFor({ captions: { ...CAPTIONS, 'facebook-reel': { text: 'a'.repeat(5001) } } });
  assert.match(long.json.refused[0].reason, /Facebook caption for the reel is 5001 characters and Facebook allows 5,000/);
  const { 'facebook-reel': _, ...without } = CAPTIONS;
  assert.match((await planFor({ captions: without })).json.refused[0].reason, /no approved Facebook caption/);
  const noChannel = await planFor({ found: foundOf(['instagram', 'tiktok', 'youtube']) });
  assert.match(noChannel.json.refused[0].reason, /no Facebook channel in the found file/);
});

/** A work folder with a story (and its cut plan), the found file and, when given, the captions file. */
async function storyWith({ captions = {}, found = foundOf(), secs, reel = false } = {}) {
  // captions: null leaves out the captions file, as a run of only stories does.
  const d = workFolder();
  await writeVideoVersion(d, 'story', 1, secs ? { secs, rate: 5 } : undefined);
  writeCutPlan(d, 'story', 1, HERO);
  if (reel) await writeVideoVersion(d, 'reel', 1);
  return { d, flags: { outputs: 'story', found: writeFound(d, found), ...(captions === null ? {} : { captions: writeCaptions(d, captions) }) } };
}
const planStory = async (opts) => { const { d, flags } = await storyWith(opts); return plan(d, flags); };

test('story: Instagram and Facebook story drafts with no caption, the AI label off and no cover frame', async () => {
  const r = await planStory();
  assert.equal(r.code, 0, r.printed);
  assert.deepEqual(r.json.posts.map((p) => p.target).sort(), ['facebook-story', 'instagram-story']);
  const ig = byTarget(r, 'instagram-story');
  assert.equal(ig.output, 'story');
  assert.equal(ig.upload.file, `output/${RECIPE}/videos/story/v-1/story.mp4`);
  assert.deepEqual(ig.createPost, {
    channelId: 'instagram-1',
    saveToDraft: true,
    metadata: { instagram: { type: 'story', shouldShareToFeed: false, isAiGenerated: false } },
  });
  assert.deepEqual(byTarget(r, 'facebook-story').createPost, { channelId: 'facebook-1', saveToDraft: true, metadata: { facebook: { type: 'story' } } });
});

test('story: any text in the captions file is left out; the AI label follows the editor, on Instagram only', async () => {
  const r = await planStory({ captions: { 'instagram-story': { text: 'Tap to see', aiGenerated: true }, 'facebook-story': { text: 'Tap', aiGenerated: true } } });
  assert.equal(r.code, 0, r.printed);
  assert.ok(!('text' in byTarget(r, 'instagram-story').createPost));
  assert.equal(byTarget(r, 'instagram-story').createPost.metadata.instagram.isAiGenerated, true);
  assert.ok(!('text' in byTarget(r, 'facebook-story').createPost));
  assert.deepEqual(byTarget(r, 'facebook-story').createPost.metadata, { facebook: { type: 'story' } });
  assert.match(byTarget(r, 'facebook-story').summary, /Facebook has none/);
});

test('story: no captions file entries are needed, but a missing channel is refused', async () => {
  const r = await planStory({ found: foundOf(['instagram']) });
  assert.equal(r.code, 1);
  assert.deepEqual(r.json.posts.map((p) => p.target), ['instagram-story']);
  assert.equal(r.json.refused[0].target, 'facebook-story');
  assert.match(r.json.refused[0].reason, /no Facebook channel in the found file/);
});

test('story: a run of only stories needs no captions file; anything that needs a caption still does', async () => {
  const r = await planStory({ captions: null });
  assert.equal(r.code, 0, r.printed);
  assert.deepEqual(r.json.posts.map((p) => p.target).sort(), ['facebook-story', 'instagram-story']);
  const { d, flags } = await storyWith({ captions: null, reel: true });
  await assert.rejects(() => plan(d, { ...flags, outputs: 'story,reel' }), /no captions file/i);
});

test('story: a story over 60 seconds is refused for both networks', async () => {
  const r = await planStory({ secs: 61 });
  assert.equal(r.code, 1);
  assert.deepEqual(r.json.posts, []);
  assert.deepEqual(r.json.refused.map((x) => x.target).sort(), ['facebook-story', 'instagram-story']);
  assert.match(r.json.refused[0].reason, /story is 61 seconds and (Facebook|Instagram) stories are 60 seconds or less/);
});

test('with both outputs finished, one plan prints the six drafts', async () => {
  const { d, flags } = await storyWith({ reel: true, captions: CAPTIONS });
  delete flags.outputs;
  const r = await plan(d, flags);
  assert.equal(r.code, 0, r.printed);
  assert.deepEqual(r.json.posts.map((p) => p.target).sort(), ['facebook-reel', 'facebook-story', 'instagram-reel', 'instagram-story', 'tiktok', 'youtube-short']);
  assert.doesNotMatch(r.printed, /shareNow|"mode"|customScheduled|addToQueue/);
  assert.ok(r.json.posts.every((p) => p.createPost.saveToDraft === true));
});

test('without a found file the first run names every target of the reel and the story, and reads the channels', async () => {
  const { d } = await storyWith({ reel: true });
  const r = await plan(d, {});
  assert.equal(r.code, 5);
  assert.deepEqual(r.json.versions.map((v) => [v.output, v.targets]), [
    ['reel', ['facebook-reel', 'instagram-reel', 'tiktok', 'youtube-short']],
    ['story', ['facebook-story', 'instagram-story']],
  ]);
});

test('refused: a TikTok caption over 2,200 characters, and a missing TikTok or YouTube channel, each named for its network', async () => {
  assert.equal((await planFor({ captions: { ...CAPTIONS, tiktok: { text: 'a'.repeat(2200) } } })).code, 0);
  const long = await planFor({ captions: { ...CAPTIONS, tiktok: { text: `${'a'.repeat(2199)}🍞` } } });
  assert.equal(long.code, 1);
  assert.match(long.json.refused[0].reason, /TikTok caption for the reel is 2201 characters and TikTok allows 2,200/);
  const none = await planFor({ found: foundOf(['instagram', 'facebook']) });
  assert.deepEqual(none.json.refused.map((x) => x.target).sort(), ['tiktok', 'youtube-short']);
  assert.match(none.json.refused.find((x) => x.target === 'tiktok').reason, /no TikTok channel in the found file/);
  assert.match(none.json.refused.find((x) => x.target === 'youtube-short').reason, /no YouTube channel in the found file/);
  assert.deepEqual(none.json.posts.map((p) => p.target).sort(), ['facebook-reel', 'instagram-reel'], 'the networks that can post still print their drafts');
});
