import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runFfmpeg, probe } from '../src/video/ffmpeg.mjs';
import { buildPlan, findFootageFolders, keepsSound, listClips, listMusic, listSfx, needsMusic, planDuration, recipeSlug, strayClipFolders, validatePlan, voiceoverName } from '../src/video/plan.mjs';
import { OUTPUTS } from '../src/video/plan.mjs';
import { gammaFor, resolveCrop, segmentArgs, swipeFilter } from '../src/video/render.mjs';
import { STEADY, readMotion, shakeOf, steadySettings } from '../src/video/steady.mjs';
import { isWebsite, renderCaption } from '../src/video/captions.mjs';
import { FALLBACK, captionFonts } from '../src/video/fonts.mjs';
import { cameraMoves, isJolt } from '../src/video/shake.mjs';
import video from '../src/commands/video.mjs';
import { check } from '../src/commands/check.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-vid-'));
// The work-folder layout (ADR 0023): the cut plan in projects/<recipe>/videos/, versioned videos in output/<recipe>/videos/.
const planPath = (cwd, slug) => path.join(cwd, 'projects', slug, 'videos', 'cut-plan.json');
// The complete reel or story is <recipe>-<type>.mp4 and the one without sounds <recipe>-<type>-wo-sounds.mp4; the full video is the same pair.
const videoDir = (cwd, slug, name, v = 1) => path.join(cwd, 'output', slug, 'videos', name, `v-${v}`);
const videoPath = (cwd, slug, name, v = 1) => path.join(videoDir(cwd, slug, name, v), `${slug}-${name}.mp4`);
const woPath = (cwd, slug, name, v = 1) => path.join(videoDir(cwd, slug, name, v), `${slug}-${name}-wo-sounds.mp4`);

async function clip(file, { w = 320, h = 568, secs = 3, audio = false, madeAt = null, noise = false } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const args = ['-y', '-f', 'lavfi', '-i', noise ? `nullsrc=size=${w}x${h}:rate=30:duration=${secs},geq=random(1)*255:128:128` : `testsrc=size=${w}x${h}:rate=30:duration=${secs}`];
  if (audio) args.push('-f', 'lavfi', '-i', `sine=frequency=440:duration=${secs}`);
  args.push('-pix_fmt', 'yuv420p', '-c:v', 'libx264', ...(audio ? ['-c:a', 'aac'] : []), ...(madeAt ? ['-metadata', `creation_time=${madeAt}`] : []), file);
  const r = await runFfmpeg(args);
  assert.equal(r.code, 0, r.stderr);
}

async function quiet(fn) {
  const log = console.log;
  let out = '';
  console.log = (s) => { out += s; };
  try { return { code: await fn(), out }; } finally { console.log = log; }
}

test('probe reads length, size and audio', async () => {
  const d = tmp();
  await clip(path.join(d, 'a.mp4'), { w: 640, h: 360, secs: 2, audio: true });
  const p = await probe(path.join(d, 'a.mp4'));
  assert.equal(p.width, 640);
  assert.equal(p.height, 360);
  assert.ok(p.duration >= 1.9 && p.duration <= 2.2);
  assert.equal(p.hasAudio, true);
});

test('clips are listed in natural filename order and non-video files are ignored', () => {
  const d = tmp();
  for (const f of ['clip10.mp4', 'clip2.mp4', 'clip1.MOV', 'notes.txt', '.hidden.mp4']) fs.writeFileSync(path.join(d, f), '');
  assert.deepEqual(listClips(d), ['clip1.MOV', 'clip2.mp4', 'clip10.mp4']);
});

test('one recipe or a parent of recipes is found; other clip folders are reported', () => {
  const d = tmp();
  fs.mkdirSync(path.join(d, 'a/side'), { recursive: true });
  fs.mkdirSync(path.join(d, 'b/top'), { recursive: true });
  fs.writeFileSync(path.join(d, 'a/side/1.mp4'), '');
  fs.writeFileSync(path.join(d, 'b/top/1.mp4'), '');
  assert.deepEqual(findFootageFolders(d).map((f) => path.basename(f)), ['a', 'b']);
  assert.deepEqual(findFootageFolders(path.join(d, 'a')), [path.join(d, 'a')]);
  fs.mkdirSync(path.join(d, 'a/extra'));
  fs.writeFileSync(path.join(d, 'a/extra/1.mp4'), '');
  assert.deepEqual(strayClipFolders(path.join(d, 'a')), ['extra']);
});

test('recipe name skips generic folders like RAW and Videos', () => {
  const d = tmp();
  assert.equal(recipeSlug(path.join(d, 'Air Fryer Garlic Bread', 'Videos', 'RAW')), 'air-fryer-garlic-bread');
  assert.equal(recipeSlug(path.join(d, 'Air Fryer Garlic Bread')), 'air-fryer-garlic-bread');
});

test('recording-time warning only appears when file times are clearly spread out', async () => {
  const d = tmp();
  const side = path.join(d, 'r', 'side');
  await clip(path.join(side, 'C1.mp4'), { secs: 1 });
  await clip(path.join(side, 'C2.mp4'), { secs: 1 });
  const now = Date.now() / 1000;
  fs.utimesSync(path.join(side, 'C1.mp4'), now, now + 0.5);
  fs.utimesSync(path.join(side, 'C2.mp4'), now, now);
  assert.deepEqual((await buildPlan(path.join(d, 'r'), d)).notes.filter((n) => /order/.test(n)), []);
  fs.utimesSync(path.join(side, 'C1.mp4'), now, now + 3600);
  assert.equal((await buildPlan(path.join(d, 'r'), d)).notes.filter((n) => /order/.test(n)).length, 1);
});

test('recording time inside the files decides the order warning, not the file times', async () => {
  const d = tmp();
  const side = path.join(d, 'r', 'side');
  await clip(path.join(side, 'C1.mp4'), { secs: 1, madeAt: '2024-08-22T02:00:00Z' });
  await clip(path.join(side, 'C2.mp4'), { secs: 1, madeAt: '2024-08-22T02:10:00Z' });
  const p = await buildPlan(path.join(d, 'r'), d);
  assert.equal(p.clips[0].recordedAt, '2024-08-22T02:00:00.000Z');
  // File times say the opposite and are minutes apart (as after a slow copy): still no warning.
  const now = Date.now() / 1000;
  fs.utimesSync(path.join(side, 'C1.mp4'), now, now + 3600);
  assert.deepEqual((await buildPlan(path.join(d, 'r'), d)).notes.filter((n) => /order/.test(n)), []);
  // Recorded in the opposite order to the names: warn.
  await clip(path.join(side, 'C3.mp4'), { secs: 1, madeAt: '2024-08-22T01:00:00Z' });
  assert.equal((await buildPlan(path.join(d, 'r'), d)).notes.filter((n) => /order/.test(n)).length, 1);
});

test('resolveCrop takes the largest centred 9:16 area, or the given crop', () => {
  assert.deepEqual(resolveCrop(null, 1920, 1080), { left: 657, top: 0, width: 606, height: 1080 });
  assert.deepEqual(resolveCrop(null, 1080, 1920), { left: 0, top: 0, width: 1080, height: 1920 });
  assert.deepEqual(resolveCrop({ left: 5, top: 6, width: 100, height: 200 }, 1920, 1080), { left: 5, top: 6, width: 100, height: 200 });
});

test('validatePlan catches unknown clips, bad times, speed, crop and too-long videos', () => {
  const plan = {
    clips: [{ angle: 'top', file: 'a.mp4', duration: 10, width: 1080, height: 1920 }],
    outputs: { story: { maxSeconds: 30, segments: [] }, reel: { maxSeconds: 59, segments: [] } },
  };
  const bad = (seg, out = 'story') => { plan.outputs[out].segments = Array.isArray(seg) ? seg : [seg]; return validatePlan(plan); };
  assert.deepEqual(bad({ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 5 }), []);
  assert.match(bad({ angle: 'side', file: 'a.mp4', subject: 'food', start: 0, end: 5 })[0], /not in the plan/);
  assert.match(bad({ angle: 'top', file: 'a.mp4', subject: 'food', start: 5, end: 5 })[0], /start and end/);
  assert.match(bad({ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 11 })[0], /past the clip length/);
  assert.match(bad({ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 5, speed: 2 })[0], /normal speed/);
  assert.deepEqual(bad({ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 5, speed: 1 }), []);
  assert.deepEqual(bad({ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 5, steady: true }), []);
  assert.match(bad({ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 5, steady: 'yes' })[0], /steady/);
  const crop = { left: 0, top: 0, width: 540, height: 960 };
  assert.deepEqual(bad({ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 5, crop, pan: { left: 540, top: 960 } }), []);
  assert.match(bad({ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 5, pan: { left: 10, top: 0 } })[0], /pan needs a crop/);
  assert.match(bad({ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 5, crop, pan: { left: 600, top: 0 } })[0], /pan must keep/);
  assert.match(bad({ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 5, crop: { left: 0, top: 0, width: 2000, height: 100 } })[0], /crop/);
  assert.match(bad({ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 5, sound: 'on' })[0], /sound must be true or false/);
  const seg = { angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 5 };
  assert.deepEqual(bad([seg, { ...seg, transition: 'swipe' }]), []);
  assert.match(bad({ ...seg, transition: 'swipe' })[0], /first segment cannot swipe/);
  assert.match(bad([seg, { ...seg, transition: 'fade' }])[0], /transition must be "swipe"/);
  assert.match(bad([seg, { ...seg, end: 0.3, transition: 'swipe' }])[0], /at least 0.4s/);
  const four = Array.from({ length: 4 }, () => ({ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 10 }));
  assert.match(bad(four)[0], /over the 30s limit/);
  assert.equal(planDuration(four), 40);
});

test('plan, frames and apply make a reel and a story from landscape and vertical clips', async () => {
  const cwd = tmp();
  const folder = path.join(cwd, 'footage', 'Garlic Bread');
  await clip(path.join(folder, 'top', 'a1.mp4'), { w: 320, h: 568, secs: 4 });
  await clip(path.join(folder, 'side', 'b1.mp4'), { w: 640, h: 360, secs: 4, audio: true });
  const { code, out } = await quiet(() => video({ args: ['plan', 'footage/Garlic Bread'], flags: {}, cwd }));
  assert.equal(code, 0);
  const planFile = planPath(cwd, 'garlic-bread');
  assert.ok(fs.existsSync(planFile));
  assert.match(out, /Some clips have sound/);
  const again = await video({ args: ['plan', 'footage/Garlic Bread'], flags: {}, cwd }).catch((e) => e.message);
  assert.match(again, /already exists/);

  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  assert.equal(plan.clips.length, 2);
  plan.outputs.reel.segments = [
    { angle: 'side', file: 'b1.mp4', subject: 'food', start: 0, end: 2 },
    { angle: 'top', file: 'a1.mp4', subject: 'food', start: 1, end: 3 },
    { angle: 'top', file: 'a1.mp4', subject: 'food', start: 0, end: 2 },
  ];
  plan.outputs.reel.music = listMusic()[0];
  fs.writeFileSync(planFile, JSON.stringify(plan));

  const fr = await quiet(() => video({ args: ['frames', planFile], flags: {}, cwd }));
  assert.equal(fr.code, 0);
  assert.ok(fs.existsSync(path.join(cwd, 'projects/garlic-bread/videos/frames/top-a1.jpg')));

  const ap = await quiet(() => video({ args: ['apply'], flags: {}, cwd }));
  assert.equal(ap.code, 0, ap.out);
  const res = JSON.parse(ap.out);
  assert.deepEqual(res[0].written.map((w) => w.output), ['reel']);
  assert.deepEqual(res[0].skipped, ['story', 'full']);
  const reel = videoPath(cwd, 'garlic-bread', 'reel');
  assert.equal(res[0].written[0].version, 'v-1');
  const assets = path.join(cwd, 'output/garlic-bread/videos/reel/v-1/assets');
  assert.deepEqual(fs.readdirSync(path.join(assets, 'clips')), ['part-001.mp4', 'part-002.mp4', 'part-003.mp4']);
  assert.ok(fs.existsSync(path.join(assets, 'cut-plan.json')));
  const info = await probe(reel);
  assert.equal(info.width, 1080);
  assert.equal(info.height, 1920);
  assert.equal(info.hasAudio, true);
  assert.equal((await probe(woPath(cwd, 'garlic-bread', 'reel'))).hasAudio, false); // the clips carry their own sound, but it is muted unless a segment asks for it
  assert.ok(Math.abs(info.duration - 6) < 0.4, `duration ${info.duration}`);

  const fin = await quiet(() => video({ args: ['frames', planFile], flags: { rendered: true }, cwd }));
  assert.match(fin.out, /finished-reel-v-1/);
  assert.doesNotMatch(fin.out, /top-a1/); // --rendered skips the raw clips
  assert.ok(info.duration <= 6.02, `reel must not pass the planned 6s: ${info.duration}`);
});

test('reel gets captions and music; story stays silent until it gets music', async () => {
  const cwd = tmp();
  await clip(path.join(cwd, 'f/r/side/a.mp4'), { w: 640, h: 360, secs: 4, audio: true });
  await clip(path.join(cwd, 'f/r/top/b.mp4'), { w: 320, h: 568, secs: 4 });
  await quiet(() => video({ args: ['plan', 'f/r'], flags: {}, cwd }));
  const planFile = planPath(cwd, 'r');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  const segs = [{ angle: 'side', file: 'a.mp4', subject: 'food', start: 0, end: 2 }, { angle: 'top', file: 'b.mp4', subject: 'food', start: 0, end: 2 }, { angle: 'side', file: 'a.mp4', subject: 'food', start: 0, end: 1 }];
  plan.outputs.reel.segments = segs;
  plan.outputs.story.segments = segs;
  plan.outputs.reel.captions = [
    { start: 0, end: 2, text: 'Air Fryer Garlic Bread' },
    { start: 2, end: 4, style: 'label', prefix: 'Add', text: 'Grated Parmesan cheese' },
    { start: 3, end: 5, text: 'Preheating your air fryer to 180°C' },
  ];
  plan.outputs.reel.music = listMusic()[0];
  fs.writeFileSync(planFile, JSON.stringify(plan));
  const ap = await quiet(() => video({ args: ['apply', planFile], flags: {}, cwd }));
  assert.equal(ap.code, 0, ap.out);
  const res = JSON.parse(ap.out)[0];
  assert.match(res.askUser, /No music yet on: story./);
  assert.ok(!fs.existsSync(videoPath(cwd, 'r', 'story')), 'the complete story waits for its voice-over or music');
  assert.ok(fs.existsSync(woPath(cwd, 'r', 'story')), 'the story without sounds never waits');
  const reel = await probe(videoPath(cwd, 'r', 'reel'));
  const story = await probe(woPath(cwd, 'r', 'story'));
  const reelAssets = path.join(cwd, 'output/r/videos/reel/v-1/assets');
  assert.equal(JSON.parse(fs.readFileSync(path.join(reelAssets, 'captions.json'), 'utf8')).length, 3);
  assert.match(fs.readFileSync(path.join(reelAssets, 'subtitles.srt'), 'utf8'), /^1\n00:00:00,000 --> 00:00:02,000\nAir Fryer Garlic Bread\n/);
  assert.ok(fs.existsSync(path.join(reelAssets, `music-${listMusic()[0]}`)));
  assert.equal(reel.hasAudio, true);
  assert.equal(story.hasAudio, false);
  assert.ok(Math.abs(reel.duration - 5) < 0.3, `reel ${reel.duration}`);
  // plan with music on the story too: it gets a sound track from the music alone
  plan.outputs.story.music = listMusic()[1];
  plan.outputs.story.voiceover = false; // the editor chose a story without a voice-over
  fs.writeFileSync(planFile, JSON.stringify(plan));
  const again = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'story' }, cwd }));
  assert.equal(again.code, 0, again.out);
  // The version that only held the story without sounds is completed in place: no second version.
  assert.equal((await probe(videoPath(cwd, 'r', 'story'))).hasAudio, true);
  assert.equal((await probe(woPath(cwd, 'r', 'story'))).hasAudio, false);
  assert.ok(!fs.existsSync(videoDir(cwd, 'r', 'story', 2)));
  assert.ok(!fs.existsSync(videoPath(cwd, 'r', 'reel', 2)), 'the reel was not re-rendered');
});

test('story takes the voice-over from the footage folder and sound effects from the bundled folder', async () => {
  const cwd = tmp();
  await clip(path.join(cwd, 'footage/soup/top/a.mp4'), { secs: 4 });
  const vo = await runFfmpeg(['-y', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=3', '-c:a', 'aac', path.join(cwd, 'footage/soup/voiceover.m4a')]);
  assert.equal(vo.code, 0, vo.stderr);
  const { out } = await quiet(() => video({ args: ['plan'], flags: {}, cwd })); // no folder: footage/
  assert.doesNotMatch(out, /No voice-over file/);
  const planFile = planPath(cwd, 'soup');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  assert.equal(plan.outputs.story.voiceover, 'voiceover.m4a');
  plan.outputs.story.segments = [{ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 4 }];
  plan.outputs.story.sfx = [{ file: 'whoosh.m4a', at: 1.5 }];
  fs.writeFileSync(planFile, JSON.stringify(plan));
  const ap = await quiet(() => video({ args: ['apply', 'projects/soup'], flags: {}, cwd }));
  assert.equal(ap.code, 0, ap.out);
  const story = await probe(videoPath(cwd, 'soup', 'story'));
  assert.equal(story.hasAudio, true);
  const assets = path.join(cwd, 'output/soup/videos/story/v-1/assets');
  assert.ok(fs.existsSync(path.join(assets, 'voiceover.m4a')));
  assert.ok(fs.existsSync(path.join(assets, 'sfx', 'whoosh.m4a')));
  // footage/ is only read.
  assert.deepEqual(fs.readdirSync(path.join(cwd, 'footage/soup')).sort(), ['top', 'voiceover.m4a']);
  // A missing voice-over is a plain failure and leaves no empty version.
  fs.rmSync(path.join(cwd, 'footage/soup/voiceover.m4a'));
  const again = await quiet(() => video({ args: ['apply', planFile], flags: {}, cwd }));
  assert.equal(again.code, 1);
  assert.match(JSON.parse(again.out)[0].failed[0].error, /voice-over "voiceover.m4a" is not in/);
  assert.ok(!fs.existsSync(path.join(cwd, 'output/soup/videos/story/v-2')));
});

test('validatePlan checks sound effects and the voice-over', () => {
  const clips = [{ angle: 'top', file: 'a.mp4', duration: 10, width: 1080, height: 1920 }];
  const seg = [{ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 4 }];
  assert.deepEqual(validatePlan({ clips, outputs: { story: { segments: seg, sfx: [{ file: 'pop.m4a', at: 1 }], voiceover: 'VO take 2.mov' } } }), []);
  const bad = validatePlan({ clips, outputs: { reel: { segments: seg, sfx: [{ file: 'boom.m4a', at: 1 }, { file: 'pop.m4a', at: 9 }], voiceover: 'notes.m4a' } } }).join(' | ');
  assert.match(bad, /sound effect 1: "boom.m4a" is not in/);
  assert.match(bad, /sound effect 2: "at" must be a time/);
  assert.match(bad, /reel: voiceover must be the file name/);
  // The editor may ask for a voice-over on the reel (with its script), or a reel without music.
  assert.deepEqual(validatePlan({ clips, outputs: { reel: { segments: seg, voiceover: 'voiceover-reel-elevenlabs.mp3', script: 'Hi there', music: false } } }), []);
  assert.match(validatePlan({ clips, outputs: { story: { segments: seg, music: false } } }).join(' '), /music false .* only for the reel/);
});

test('the reel needs music and the story a voice-over, unless the editor asks otherwise', () => {
  assert.equal(needsMusic('reel', { music: null }), true);
  assert.equal(needsMusic('reel', { music: null, voiceover: 'vo.mp3' }), true, 'a reel with a voice-over still has music');
  assert.equal(needsMusic('reel', { music: false }), false, 'the editor said no music');
  assert.equal(needsMusic('story', { music: null, voiceover: 'vo.mp3' }), false);
  assert.equal(needsMusic('story', { music: null, voiceover: null }), true, 'a story without a voice-over needs music');
  assert.equal(keepsSound({}, { music: 'a.m4a' }), false);
  assert.equal(keepsSound({ sound: true }, { music: 'a.m4a' }), true);
  assert.equal(keepsSound({}, { music: false }), true, 'no music: the clips play their own sound');
  assert.equal(keepsSound({ sound: false }, { music: false }), false);
  assert.equal(voiceoverName('story', 'fish'), 'voiceover-fish.mp3');
  assert.equal(voiceoverName('reel', 'elevenlabs'), 'voiceover-reel-elevenlabs.mp3');
});

test('voice refuses --only without an equals sign or with an unknown output, before calling any voice tool', async () => {
  const cwd = tmp();
  await assert.rejects(() => video({ args: ['voice', cwd], flags: { tool: 'elevenlabs', only: true }, cwd }), /--only=reel or --only=story/);
  await assert.rejects(() => video({ args: ['voice', cwd], flags: { tool: 'elevenlabs', only: 'tiktok' }, cwd }), /Unknown output\(s\): tiktok/);
});

test('the website on the end card is drawn in SF Pro, other step captions in Montra', async () => {
  const fonts = captionFonts(tmp()); // the skill's bundled fonts
  assert.ok(isWebsite({ text: 'COOKITREALGOOD.COM', effect: 'zoom-out' }));
  assert.ok(!isWebsite({ text: 'For more recipes,\nvisit our website' }));
  assert.ok(!isWebsite({ text: 'cookitrealgood.com', style: 'label' }));
  const sf = await renderCaption({ text: 'COOKITREALGOOD.COM' }, fonts);
  const montra = await renderCaption({ text: 'COOKITREALGOOD.COM' }, { ...fonts, label: FALLBACK });
  assert.notDeepEqual(sf.png, montra.png, 'SF Pro, not Montra');
  assert.ok(Math.abs(sf.width - montra.width) < 60, `about the width it had: ${sf.width} vs ${montra.width}`);
  assert.ok(Math.abs(sf.top + sf.height / 2 - (montra.top + montra.height / 2)) < 10, 'in the same place');
});

test('the shake measure tells a wobble from a still shot and a smooth glide', () => {
  const trf = ['VID.STAB 1', 'Frame 1 (List 0 [])', 'Frame 2 (List 3 [(LM 4 -2 10 10 64 0.5 1.0),(LM 5 -2 30 10 64 0.5 1.0),(LM -40 9 50 10 64 0.5 1.0)])'].join('\n');
  assert.deepEqual(readMotion(trf), [[0, 0], [4, -2]], 'each frame moves by the median of its blocks');
  const still = Array.from({ length: 60 }, () => [0, 0]);
  const glide = Array.from({ length: 60 }, () => [3, 1]);
  const wobble = Array.from({ length: 60 }, (_, i) => [i % 4 < 2 ? 20 : -20, 0]);
  assert.equal(shakeOf(still, 30).shake, 0);
  assert.ok(shakeOf(glide, 30).shake < 1, `a smooth glide is not shake: ${shakeOf(glide, 30).shake}`);
  assert.ok(shakeOf(wobble, 30, { scale: 2 }).shake > STEADY.maxShake, 'a wobble is');
  const crop = { width: 606, height: 1080 };
  const calm = steadySettings(0, still, 30, crop).zoom;
  assert.ok(calm >= STEADY.zoom.min && calm <= 8, `a calm shot zooms in only for the turn: ${calm}%`);
  const big = steadySettings(0, Array.from({ length: 60 }, (_, i) => [i < 10 ? 40 : 0, 0]), 30, crop);
  assert.equal(big.zoom, STEADY.zoom.max, 'never zoomed past the agreed 15%');
  assert.equal(steadySettings(1, still, 30, crop).zoom, 15);
  // A frame shifted and turned to the limit stays inside the zoom: shift on both sides plus the turn's share fit in it.
  const wide = { width: 1215, height: 2160 };
  for (const [s, c] of [[big, crop], [steadySettings(0, still, 30, crop), crop], [steadySettings(1, still, 30, crop), crop], [steadySettings(1, still, 30, wide), wide]]) {
    assert.ok(s.maxshift > 0 && s.maxangle > 0, JSON.stringify(s));
    assert.ok((2 * s.maxshift) / c.width + (c.height / c.width) * Math.sin(s.maxangle) <= s.zoom / 100 + 1e-9, `no edge shows: ${JSON.stringify(s)}`);
  }
});

test('a shaky shot is found on its raw clip and steadied before the join; a tripod shot is left as filmed', async () => {
  const cwd = tmp();
  const dir = path.join(cwd, 'f/r/side');
  fs.mkdirSync(dir, { recursive: true });
  // A hand-held wobble: a still, detailed picture swaying a dozen pixels about twice a second. And a tripod shot.
  const still = path.join(cwd, 'still.png');
  assert.equal((await runFfmpeg(['-y', '-f', 'lavfi', '-i', 'mandelbrot=size=960x540:start_scale=0.3:end_scale=0.3:end_pts=1', '-frames:v', '1', still])).code, 0);
  const wobble = await runFfmpeg(['-y', '-loop', '1', '-framerate', '30', '-t', '3', '-i', still, '-vf', "crop=640:360:'160+12*sin(t*9)':'90+10*sin(t*13)'", '-c:v', 'libx264', '-pix_fmt', 'yuv420p', path.join(dir, 'a.mp4')]);
  assert.equal(wobble.code, 0, wobble.stderr);
  await clip(path.join(dir, 'b.mp4'), { w: 640, h: 360, secs: 3 });
  await quiet(() => video({ args: ['plan', 'f/r'], flags: {}, cwd }));
  const planFile = planPath(cwd, 'r');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  plan.outputs.reel.segments = [{ angle: 'side', file: 'a.mp4', subject: 'food', start: 0.5, end: 2 }, { angle: 'side', file: 'b.mp4', subject: 'food', start: 0, end: 1.5 }];
  plan.outputs.reel.music = listMusic()[0];
  fs.writeFileSync(planFile, JSON.stringify(plan));
  const ap = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'reel' }, cwd }));
  assert.equal(ap.code, 0, ap.out);
  const w = JSON.parse(ap.out)[0].written[0];
  assert.equal(w.steadied?.length, 1, ap.out);
  assert.equal(w.steadied[0].segment, 1, 'only the wobbly shot is steadied');
  // How far the stabiliser gets on this synthetic wobble varies between machines (about 16 here, 24 to 43 on the CI runner),
  // so check that steadying helps and that the verdict agrees with the limit, not an exact figure.
  assert.ok(w.steadied[0].shakeAfter < w.steadied[0].shakeBefore * 0.9, JSON.stringify(w.steadied[0]));
  assert.equal(w.steadied[0].steady, w.steadied[0].shakeAfter <= STEADY.maxShake, JSON.stringify(w.steadied[0]));
  const kept = JSON.parse(fs.readFileSync(path.join(cwd, 'output/r/videos/reel/v-1/assets/cut-plan.json'), 'utf8')).outputs.reel.segments[0];
  assert.ok(Math.abs((kept.end - kept.start) - 1.5) < 0.01, 'a moved segment keeps its length');
});

test('the music dips under the voice-over and the voice is levelled', async () => {
  const cwd = tmp();
  await clip(path.join(cwd, 'footage/soup/top/a.mp4'), { secs: 6 });
  // A voice that speaks from 2s to 4s only: a 300Hz tone, quiet as recorded.
  const vo = await runFfmpeg(['-y', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=6', '-af', "volume=0.1,volume='if(between(t,2,4),1,0)':eval=frame", '-c:a', 'aac', path.join(cwd, 'footage/soup/voiceover.m4a')]);
  assert.equal(vo.code, 0, vo.stderr);
  await quiet(() => video({ args: ['plan'], flags: {}, cwd }));
  const planFile = planPath(cwd, 'soup');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  plan.outputs.story.segments = [{ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 6 }];
  plan.outputs.story.music = listMusic()[0];
  fs.writeFileSync(planFile, JSON.stringify(plan));
  const ap = await quiet(() => video({ args: ['apply', planFile], flags: {}, cwd }));
  assert.equal(ap.code, 0, ap.out);
  assert.equal(JSON.parse(ap.out)[0].askUser, undefined, 'a story with a voice-over does not ask for music');
  // The music alone (the voice's tone cut out): quieter while the voice speaks than before it.
  const level = async (from, to, af) => {
    const r = await runFfmpeg(['-ss', String(from), '-t', String(to - from), '-i', videoPath(cwd, 'soup', 'story'), '-vn', '-af', `${af},astats=metadata=0`, '-f', 'null', '-']);
    return Number([...r.stderr.matchAll(/RMS level dB: (-?[\d.]+|-inf)/g)].at(-1)[1]);
  };
  const cut = 'bandreject=f=300:width_type=h:w=120,bandreject=f=300:width_type=h:w=120';
  const before = await level(1.0, 1.9, cut);
  const during = await level(2.6, 3.6, cut);
  assert.ok(before - during > 4, `music dips under the voice: ${before} dB before, ${during} dB during`);
  const voice = await level(2.6, 3.6, 'bandpass=f=300:width_type=h:w=60');
  assert.ok(voice > during + 6, `the voice stands well above the music: ${voice} vs ${during} dB`);
});

test('validatePlan checks captions and music names', () => {
  const clips = [{ angle: 'top', file: 'a.mp4', duration: 10, width: 1080, height: 1920 }];
  const seg = [{ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 4 }];
  const base = (o) => ({ clips, outputs: { reel: { segments: seg, ...o } } });
  assert.deepEqual(validatePlan(base({ captions: [{ start: 0, end: 2, text: 'Hi' }], music: listMusic()[0] })), []);
  const bad = validatePlan(base({ captions: [{ start: 3, end: 6, text: 'x' }, { start: 2, end: 1, text: 'y' }, { start: 0, end: 1, text: ' ' }, { start: 0, end: 1, text: 'z', prefix: 'Add' }], music: 'nope.m4a' })).join(' | ');
  assert.match(bad, /caption 1: ends at 6s/);
  assert.match(bad, /caption 2: start and end/);
  assert.match(bad, /caption 3: text is empty/);
  assert.match(bad, /caption 4: prefix only works/);
  assert.match(bad, /music "nope.m4a"/);
  assert.deepEqual(validatePlan(base({ captions: [{ start: 0, end: 1, text: "Don't miss this", style: 'subtitle', highlight: 2 }] })), []);
  const sub = validatePlan(base({ captions: [{ start: 0, end: 1, text: 'Two words', style: 'subtitle', highlight: 2 }, { start: 0, end: 1, text: 'Hi', highlight: 0 }] })).join(' | ');
  assert.match(sub, /caption 1: highlight is the number/);
  assert.match(sub, /caption 2: highlight is the number/);
});

test('every bundled music track is a readable audio file', async () => {
  const tracks = listMusic();
  assert.ok(tracks.length >= 20);
  const { MUSIC_DIR } = await import('../src/video/plan.mjs');
  const r = await runFfmpeg(['-i', path.join(MUSIC_DIR, tracks[0]), '-f', 'null', '-']);
  assert.equal(r.code, 0, r.stderr);
});

test('apply refuses a plan that is over the limit and renders nothing', async () => {
  const cwd = tmp();
  await clip(path.join(cwd, 'f/r/top/a.mp4'), { secs: 4 });
  await quiet(() => video({ args: ['plan', 'f/r'], flags: {}, cwd }));
  const planFile = planPath(cwd, 'r');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  plan.outputs.story.maxSeconds = 120; // editing the limit in the plan must not lift it
  plan.outputs.story.segments = Array.from({ length: 8 }, () => ({ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 4 }));
  fs.writeFileSync(planFile, JSON.stringify(plan));
  const r = await quiet(() => video({ args: ['apply', planFile], flags: {}, cwd }));
  assert.equal(r.code, 1);
  assert.match(r.out, /over the 30s limit/);
  assert.ok(!fs.existsSync(path.join(cwd, 'output/r/videos/story')));
});

test('a plan without an outputs section is a plain problem, not a crash', async () => {
  const cwd = tmp();
  await clip(path.join(cwd, 'f/r/top/a.mp4'), { secs: 2 });
  await quiet(() => video({ args: ['plan', 'f/r'], flags: {}, cwd }));
  const planFile = planPath(cwd, 'r');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  delete plan.outputs;
  fs.writeFileSync(planFile, JSON.stringify(plan));
  const r = await quiet(() => video({ args: ['apply', planFile], flags: {}, cwd }));
  assert.equal(r.code, 1);
  assert.match(r.out, /no outputs section/);
});

test('each part is cut to whole frames rounded down so a video never passes its cap', () => {
  const clipInfo = { width: 1080, height: 1920 };
  const args = segmentArgs({ start: 0, end: 2.01 }, clipInfo, 'in.mp4', 'out.mp4');
  assert.equal(args[args.indexOf('-frames:v') + 1], '60');
  const vf = args[args.indexOf('-vf') + 1];
  assert.match(vf, /eq=contrast=1.08:saturation=1.2:gamma=1,cas=/);
  assert.doesNotMatch(vf, /vidstab/);
  const steady = segmentArgs({ start: 0, end: 2 }, clipInfo, 'in.mp4', 'out.mp4', { gamma: 1.1, trf: 'C:\\t\\p.trf', stab: { smoothing: 30, zoom: 9, maxshift: 27, maxangle: 0.03 } });
  assert.match(steady[steady.indexOf('-vf') + 1], /vidstabtransform=input='C\\:\/t\/p\.trf':smoothing=30:maxshift=27:maxangle=0\.03:optzoom=0:zoom=9.*gamma=1\.1/);
});

test('gammaFor lifts a dim part and tones down a bright one, within bounds', () => {
  assert.equal(gammaFor(115), 1);
  assert.equal(gammaFor(40), 1.15);
  assert.equal(gammaFor(200), 0.95);
  assert.ok(gammaFor(110) > 1 && gammaFor(110) < 1.15);
});

test('a placeholder recording time (1970) counts as missing', async () => {
  const d = tmp();
  await clip(path.join(d, 'a.mp4'), { secs: 1, madeAt: '1970-01-01T00:00:00Z' });
  assert.equal((await probe(path.join(d, 'a.mp4'))).recordedAt, null);
  await clip(path.join(d, 'b.mp4'), { secs: 1, madeAt: '2024-08-22T02:00:00Z' });
  assert.equal((await probe(path.join(d, 'b.mp4'))).recordedAt, '2024-08-22T02:00:00.000Z');
});

test('plan warns when only one angle has clips and rejects an empty folder', async () => {
  const cwd = tmp();
  await clip(path.join(cwd, 'f/top/a.mp4'), { secs: 1 });
  const p = await buildPlan(path.join(cwd, 'f'), cwd);
  assert.match(p.notes.join(' '), /No clips in side/);
  fs.mkdirSync(path.join(cwd, 'empty'));
  await assert.rejects(video({ args: ['plan', 'empty'], flags: {}, cwd }), /No video clips/);
});

test('cirg check knows cirg-create-short-videos and needs only the ElevenLabs key and voice', async () => {
  const r = await check('cirg-create-short-videos', { cwd: tmp(), offline: true, env: { ELEVENLABS_API_KEY: 'k', ELEVENLABS_VOICE_ID: 'v' } });
  assert.equal(r.ok, true);
});

test('probe reads a clip whose header has no duration', async () => {
  const d = tmp();
  const r = await runFfmpeg(['-y', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=30:duration=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-f', 'matroska', '-live', '1', path.join(d, 'n.mkv')]);
  assert.equal(r.code, 0, r.stderr);
  const p = await probe(path.join(d, 'n.mkv'));
  assert.ok(p.duration >= 1.8 && p.duration <= 2.3, `duration ${p.duration}`);
});

test('validatePlan reports a null output or segment instead of throwing', () => {
  const plan = { clips: [], outputs: { reel: null, story: { segments: [null] } } };
  const problems = validatePlan(plan);
  assert.equal(problems.length, 2);
  assert.match(problems.join(' '), /reel: must be an object/);
  assert.match(problems.join(' '), /story segment 1: must be an object/);
});

test('plan --force removes the old sheets but keeps finished versions; apply names the missing footage folder', async () => {
  const d = tmp();
  await clip(path.join(d, 'raw/pasta/side/a.mp4'), { secs: 2 });
  assert.equal((await quiet(() => video({ args: ['plan', 'raw/pasta'], flags: {}, cwd: d }))).code, 0);
  const out = path.join(d, 'projects/pasta/videos');
  const made = videoPath(d, 'pasta', 'story');
  fs.mkdirSync(path.dirname(made), { recursive: true });
  fs.writeFileSync(made, 'old');
  fs.mkdirSync(path.join(out, 'frames'));
  assert.equal((await quiet(() => video({ args: ['plan', 'raw/pasta'], flags: { force: true }, cwd: d }))).code, 0);
  assert.ok(fs.existsSync(made), 'output versions are never deleted');
  assert.ok(!fs.existsSync(path.join(out, 'frames')));
  assert.ok(fs.existsSync(path.join(out, 'cut-plan.json')));
  const elsewhere = tmp();
  const r = await quiet(() => video({ args: ['apply', path.join(out, 'cut-plan.json')], flags: {}, cwd: elsewhere }));
  assert.equal(r.code, 1);
  assert.match(r.out, /footage folder .* was not found/);
});

test('caption fonts come from fonts/ in the work folder, else the bundled Khula, and say what is missing', async () => {
  const { captionFonts, FALLBACK } = await import('../src/video/fonts.mjs');
  const { renderCaption } = await import('../src/video/captions.mjs');
  const noAssets = { assetsDir: tmp() };
  const empty = captionFonts(tmp(), noAssets);
  assert.equal(empty.title, FALLBACK);
  assert.deepEqual(empty.missing.map((m) => m.font), ['Montra Regular', 'SF Pro', 'Google Sans Flex ExtraBold']);

  const cwd = tmp();
  const bundled = path.join('skills', 'cirg-image-edit', 'assets', 'fonts');
  fs.mkdirSync(path.join(cwd, 'fonts'));
  fs.copyFileSync(path.join(bundled, 'Khula-ExtraBold.ttf'), path.join(cwd, 'fonts', 'Montra-Regular.ttf'));
  fs.copyFileSync(path.join(bundled, 'Khula-Bold.ttf'), path.join(cwd, 'fonts', 'SF-Pro-Display-Regular.ttf'));
  fs.copyFileSync(path.join(bundled, 'Khula-ExtraBold.ttf'), path.join(cwd, 'fonts', 'SF-Pro-Text-Medium.ttf'));
  const f = captionFonts(cwd, noAssets);
  assert.equal(path.basename(f.title.family), 'Montra-Regular.ttf');
  assert.equal(path.basename(f.label.family), 'SF-Pro-Text-Medium.ttf');
  assert.deepEqual(f.missing.map((m) => m.font), ['Google Sans Flex ExtraBold']);

  const step = await renderCaption({ text: 'Preheat to 180°C' }, f);
  const label = await renderCaption({ text: 'Softened butter', style: 'label', prefix: 'Add' }, f);
  assert.ok(step.width > 100 && step.height > 30 && label.width > 100);

  // The skill's assets/fonts/ is used when the work folder has none; the work folder wins when both have one.
  const assets = tmp();
  fs.copyFileSync(path.join(bundled, 'Khula-Bold.ttf'), path.join(assets, 'montra-asset.ttf'));
  assert.equal(path.basename(captionFonts(tmp(), { assetsDir: assets }).title.family), 'montra-asset.ttf');
  assert.equal(path.basename(captionFonts(cwd, { assetsDir: assets }).title.family), 'Montra-Regular.ttf');
});

test('the reel allows 100s, like the team\'s longest legacy reels', () => {
  const plan = { clips: [{ angle: 'top', file: 'a.mp4', duration: 60, width: 1080, height: 1920 }], outputs: { reel: { segments: [] } } };
  plan.outputs.reel.segments = [{ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 50 }, { angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 46 }];
  assert.deepEqual(validatePlan(plan), []);
  plan.outputs.reel.segments.push({ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 5 });
  assert.match(validatePlan(plan)[0], /over the 100s limit/);
});

test('validatePlan checks rim labels and clock icons', () => {
  const plan = { clips: [{ angle: 'top', file: 'a.mp4', duration: 10, width: 1080, height: 1920 }], outputs: { reel: { segments: [{ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 10 }] } } };
  const bad = (c) => { plan.outputs.reel.captions = [c]; return validatePlan(plan); };
  const rim = { x: 540, y: 960, radius: 360, angle: -40 };
  assert.deepEqual(bad({ start: 0, end: 3, style: 'label', text: 'Lemon juice', rim }), []);
  assert.match(bad({ start: 0, end: 3, style: 'label', text: 'Lemon juice', rim: { ...rim, angle: 170 } })[0], /rim needs/);
  assert.match(bad({ start: 0, end: 3, style: 'label', text: 'Lemon juice', rim: { x: 560, y: 990, radius: 530, angle: 60 } })[0], /run off the picture/);
  assert.deepEqual(bad({ start: 0, end: 3, style: 'label', text: 'Lemon juice', prefix: 'Add', rim }), []);
  assert.match(bad({ start: 0, end: 3, text: 'Mix them', rim })[0], /rim only works with style "label"/);
  assert.deepEqual(bad({ start: 2, end: 3.2, style: 'clock' }), []);
  assert.match(bad({ start: 2, end: 8, style: 'clock' })[0], /clock stays/);
  assert.match(bad({ start: 2, end: 3.2, style: 'clock', text: '10 mins later' })[0], /no text or effect/);
  assert.match(bad({ start: 0, end: 3, style: 'label', text: 'Lemon juice', rim: { ...rim, angle: 120 } })[0], /rim needs/);
});

test('a rim label whose end leaves the picture is refused when drawn', async () => {
  const { renderCaption } = await import('../src/video/captions.mjs');
  await assert.rejects(renderCaption({ style: 'label', text: 'Chopped parsley', rim: { x: 980, y: 990, radius: 530, angle: 0 } }), /runs off the picture/);
  const ok = await renderCaption({ style: 'label', text: 'Chopped parsley', rim: { x: 560, y: 990, radius: 530, angle: 0 } });
  assert.ok(ok.width > 100);
});

test('a swipe slides the part across mirrored copies only at its start and/or end', () => {
  assert.deepEqual(swipeFilter(3), []);
  const both = swipeFilter(3, { swipeIn: true, swipeOut: true }).join(',');
  assert.match(both, /hstack=inputs=3/);
  assert.match(both, /lt\(t,0\.2\)/);
  assert.match(both, /gt\(t,2\.8\)/);
  const args = segmentArgs({ start: 0, end: 2, transition: 'swipe' }, { width: 1080, height: 1920 }, 'in.mp4', 'out.mp4');
  assert.match(args[args.indexOf('-vf') + 1], /hstack/);
});

test('apply renders swipes, labels on a bowl rim and a clock icon', async () => {
  const cwd = tmp();
  await clip(path.join(cwd, 'f/r/top/a.mp4'), { w: 640, h: 360, secs: 3, audio: true });
  await clip(path.join(cwd, 'f/r/side/b.mp4'), { w: 320, h: 568, secs: 3 });
  await quiet(() => video({ args: ['plan', 'f/r'], flags: {}, cwd }));
  const planFile = planPath(cwd, 'r');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  plan.outputs.reel.segments = [
    { angle: 'side', file: 'b.mp4', subject: 'food', start: 0, end: 2 },
    { angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 2, transition: 'swipe' },
    { angle: 'side', file: 'b.mp4', subject: 'food', start: 1, end: 3, transition: 'swipe' },
  ];
  plan.outputs.reel.captions = [
    { start: 2, end: 4, style: 'label', text: 'Lemon juice', rim: { x: 540, y: 960, radius: 380, angle: -35 } },
    { start: 2.5, end: 4, style: 'label', text: 'Water', rim: { x: 540, y: 960, radius: 380, angle: 35 } },
    { start: 3, end: 4.2, style: 'clock' },
  ];
  plan.outputs.reel.music = listMusic()[0];
  fs.writeFileSync(planFile, JSON.stringify(plan));
  const ap = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'reel' }, cwd }));
  assert.equal(ap.code, 0, ap.out);
  const reel = await probe(woPath(cwd, 'r', 'reel'));
  assert.ok(Math.abs(reel.duration - 6) < 0.2, `reel ${reel.duration}`);
  assert.equal(reel.hasAudio, false, 'clip sound stays muted without "sound": true');
  const srt = fs.readFileSync(path.join(cwd, 'output/r/videos/reel/v-1/assets/subtitles.srt'), 'utf8');
  assert.doesNotMatch(srt, /undefined/);
  const fr = await quiet(() => video({ args: ['frames', planFile], flags: { rendered: true }, cwd }));
  assert.equal(fr.code, 0, fr.out);
  const finished = JSON.parse(fr.out)[0].clips.find((c) => c.parts);
  assert.deepEqual(finished.parts.map((p) => [p.tile, p.subject]), [[0, 'food'], [1, 'food'], [2, 'food']]);
  assert.ok(fs.existsSync(path.join(cwd, finished.partsSheet)), 'one picture per part');
});

test('validatePlan asks for the subject of every segment', () => {
  const clips = [{ angle: 'top', file: 'a.mp4', duration: 10, width: 1080, height: 1920 }];
  const plan = (s) => ({ clips, outputs: { reel: { segments: [{ angle: 'top', file: 'a.mp4', start: 0, end: 2, ...s }] } } });
  assert.match(validatePlan(plan({}))[0], /name its subject/);
  assert.match(validatePlan(plan({ subject: '  ' }))[0], /name its subject/);
  assert.deepEqual(validatePlan(plan({ subject: 'empty beat' })), []);
});

// A grey picture with detail everywhere (a seeded random pattern, smoothed a little), seen through a window at (ox, oy).
function scene(w, h, ox = 0, oy = 0, seed = 7) {
  const W = w + 80;
  const H = h + 80;
  const big = new Uint8Array(W * H);
  let s = seed;
  for (let i = 0; i < big.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; big[i] = (s >> 16) & 255; }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x + 40 + ox;
    const Y = y + 40 + oy;
    out[y * w + x] = (big[Y * W + X] + big[Y * W + X + 1] + big[(Y + 1) * W + X] + big[(Y + 1) * W + X + 1]) >> 2;
  }
  return out;
}

test('the shake check tells a moving camera from food moving in a still shot', () => {
  const w = 160;
  const h = 284;
  // A tripod shot: the same view every look, with a block of "food" changing in the middle.
  const still = Array.from({ length: 12 }, (_, i) => {
    const f = scene(w, h);
    const food = scene(w, h, 0, 0, 100 + i);
    for (let y = 100; y < 190; y++) for (let x = 40; x < 120; x++) f[y * w + x] = food[y * w + x];
    return f;
  });
  assert.equal(cameraMoves(still, w, h).moves, false);
  // A hand-held shot: the whole view drifts a few pixels each look.
  const handHeld = Array.from({ length: 12 }, (_, i) => scene(w, h, (i * 3) % 20 - 10, (i * 2) % 12 - 6));
  assert.equal(cameraMoves(handHeld, w, h).moves, true);
});

test('the shake check flags a cut between the same view moved a little, not a jump cut or a new shot', () => {
  const w = 160;
  const h = 284;
  const a = scene(w, h);
  assert.equal(isJolt(a, scene(w, h, 24, 6), w, h).jolt, true, 'the same view moved: a jolt');
  assert.equal(isJolt(a, scene(w, h), w, h).jolt, false, 'identical framing: a jump cut');
  assert.equal(isJolt(a, scene(w, h).reverse(), w, h).jolt, false, 'another shot (the view turned round)');
});

test('apply warns when a cut jolts', async () => {
  const cwd = tmp();
  const file = path.join(cwd, 'f/r/side/a.mp4');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await runFfmpeg(['-y', '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30:duration=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', file]);
  await quiet(() => video({ args: ['plan', 'f/r'], flags: {}, cwd }));
  const planFile = planPath(cwd, 'r');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  plan.outputs.reel.segments = [
    { angle: 'side', file: 'a.mp4', subject: 'pattern', start: 0, end: 1, crop: { left: 400, top: 0, width: 404, height: 720 } },
    { angle: 'side', file: 'a.mp4', subject: 'pattern', start: 1, end: 2, crop: { left: 460, top: 0, width: 404, height: 720 } },
  ];
  fs.writeFileSync(planFile, JSON.stringify(plan));
  const ap = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'reel' }, cwd }));
  assert.equal(ap.code, 0, ap.out);
  const [r] = JSON.parse(ap.out);
  assert.match(r.written[0].shake?.[0] ?? '', /segment 2 .*jolts/);
  assert.match(r.fixShake, /reel/);
});

// Each output carries its own frame (width, height, frame rate, sound rate); nothing reads one shared frame.
const wide = { width: 1920, height: 1080, fps: 25, sampleRate: 48000 };

test('reel and story each carry the frame they always had', async () => {
  const { OUTPUTS } = await import('../src/video/plan.mjs');
  for (const name of ['reel', 'story']) {
    const { width, height, fps, sampleRate } = OUTPUTS[name];
    assert.deepEqual({ width, height, fps, sampleRate }, { width: 1080, height: 1920, fps: 30, sampleRate: 44100 }, name);
  }
});

test('cutting reads the frame of the output being made', async () => {
  const { segmentFrames } = await import('../src/video/render.mjs');
  assert.deepEqual(resolveCrop(null, 1920, 1080, wide), { left: 0, top: 0, width: 1920, height: 1080 });
  assert.equal(segmentFrames({ start: 0, end: 2 }, wide), 50);
  assert.equal(segmentFrames({ start: 0, end: 2 }), 60);
  const args = segmentArgs({ start: 0, end: 2 }, { width: 3840, height: 2160 }, 'in.mp4', 'out.mp4', {}, {}, wide);
  const vf = args[args.indexOf('-vf') + 1];
  assert.match(vf, /scale=1920:1080/);
  assert.match(vf, /fps=25/);
  assert.equal(args[args.indexOf('-frames:v') + 1], '50');
  assert.equal(args[args.indexOf('-r') + 1], '25');
  assert.match(swipeFilter(3, { swipeIn: true }, wide).join(','), /crop=1920:1080:/);
});

test('the logo, captions and clock read the frame of the output being made', async () => {
  const { renderLogo } = await import('../src/video/logo.mjs');
  const { renderClock } = await import('../src/video/captions.mjs');
  assert.ok((await renderLogo(wide)).left > (await renderLogo()).left, 'the logo sits at the right edge of a wider frame');
  assert.equal((await renderClock(1, wide)).frames.length, 25);
  assert.equal((await renderClock(1)).frames.length, 30);
  const rim = { style: 'label', text: 'Chopped parsley', rim: { x: 980, y: 990, radius: 530, angle: 0 } };
  await assert.rejects(renderCaption(rim), /runs off the picture/);
  await renderCaption(rim, undefined, wide);
});

// The full video: a third output, 16:9 at 59.94fps, made by the same commands as the reel (ADR 0029).
async function fullFixture() {
  const cwd = tmp();
  await clip(path.join(cwd, 'footage/Pasta/side/s1.mp4'), { w: 640, h: 360, secs: 4, audio: true });
  await clip(path.join(cwd, 'footage/Pasta/top/t1.mp4'), { w: 640, h: 360, secs: 4 });
  await quiet(() => video({ args: ['plan', 'footage/Pasta'], flags: {}, cwd }));
  const planFile = planPath(cwd, 'pasta');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  plan.outputs.full.title = 'Pasta';
  plan.outputs.full.captions = [...CAPTION];
  return { cwd, planFile, plan };
}
const CAPTION = [{ text: 'Mix.', start: 2, end: 3 }]; // a full video always has captions, after its first segment (test/full-captions.test.mjs)
const seg = (angle, file, start, end, extra = {}) => ({ angle, file, subject: 'food', start, end, ...extra });
const save = (f, p) => fs.writeFileSync(f, JSON.stringify(p));
/** At least 13s more of one clip (`secs` long), the room a full video needs for its closing scene (test/full-closing.test.mjs). */
const tail = (angle, file, secs = 4, extra = {}) => Array.from({ length: Math.ceil(13 / secs) }, () => seg(angle, file, 0, secs, { steady: false, ...extra }));

test('plan writes an empty full output next to reel and story', async () => {
  const { plan } = await fullFixture();
  assert.deepEqual(Object.keys(plan.outputs), ['reel', 'story', 'full']);
  assert.deepEqual(plan.outputs.full.segments, []);
  assert.equal(plan.outputs.full.maxSeconds, 210);
});

test('apply --only=full renders 1920x1080 at 59.94fps with the clips\' sound at 48 kHz, and leaves the reel alone', async () => {
  const { cwd, planFile, plan } = await fullFixture();
  plan.outputs.reel.segments = [seg('side', 's1.mp4', 0, 2)];
  plan.outputs.reel.music = false;
  plan.outputs.full.music = false; // the clips' own sound: these tests are about the picture (music has its own tests, test/full-music.test.mjs)
  plan.outputs.full.segments = [seg('side', 's1.mp4', 0, 2), seg('top', 't1.mp4', 1, 3.5), ...tail('side', 's1.mp4')];
  save(planFile, plan);
  const r = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'full' }, cwd }));
  assert.equal(r.code, 0, r.out);
  const res = JSON.parse(r.out);
  assert.deepEqual(res[0].written.map((w) => w.output), ['full']);
  assert.ok(!fs.existsSync(path.join(cwd, 'output/pasta/videos/reel')), 'the reel is not rendered');
  assert.ok(!res[0].askUser, 'no music question with music false');
  const file = videoPath(cwd, 'pasta', 'full');
  const info = await probe(file);
  assert.equal(info.width, 1920);
  assert.equal(info.height, 1080);
  assert.ok(Math.abs(info.fps - 59.94) < 0.01, `fps ${info.fps}`);
  assert.ok(info.hasAudio, 'the clips\' own sound is kept');
  assert.equal(info.sampleRate, 48000);
  assert.ok(info.duration <= 20.5 + 0.02 && info.duration > 20.3, `duration ${info.duration}`);
  assert.ok(fs.existsSync(path.join(cwd, 'output/pasta/videos/full/v-1/assets/cut-plan.json')));
  assert.deepEqual(fs.readdirSync(path.join(cwd, 'output/pasta/videos/full/v-1/assets/clips')), ['part-001.mp4', 'part-002.mp4', 'part-003.mp4', 'part-004.mp4', 'part-005.mp4', 'part-006.mp4']);
});

test('a plan made before full existed still renders reel and skips full', async () => {
  const { cwd, planFile, plan } = await fullFixture();
  delete plan.outputs.full;
  plan.outputs.reel.segments = [seg('side', 's1.mp4', 0, 2)];
  plan.outputs.reel.music = false;
  save(planFile, plan);
  const r = await quiet(() => video({ args: ['apply', planFile], flags: {}, cwd }));
  assert.equal(r.code, 0, r.out);
  const res = JSON.parse(r.out);
  assert.deepEqual(res[0].written.map((w) => w.output), ['reel']);
  assert.deepEqual(res[0].skipped, ['story', 'full']);
});

test('the reel and story still come out 1080x1920 at 30fps and 44.1 kHz, next to a full video', async () => {
  const { cwd, planFile, plan } = await fullFixture();
  plan.outputs.reel.segments = [seg('side', 's1.mp4', 0, 2)];
  plan.outputs.reel.music = false;
  plan.outputs.story.segments = [seg('top', 't1.mp4', 0, 2)];
  plan.outputs.story.music = listMusic()[0];
  plan.outputs.story.voiceover = false;
  plan.outputs.full.music = false; // the clips' own sound: these tests are about the picture (music has its own tests, test/full-music.test.mjs)
  plan.outputs.full.segments = [seg('side', 's1.mp4', 0, 2), seg('side', 's1.mp4', 0, 1), ...tail('side', 's1.mp4')];
  save(planFile, plan);
  const r = await quiet(() => video({ args: ['apply', planFile], flags: {}, cwd }));
  assert.equal(r.code, 0, r.out);
  for (const name of ['reel', 'story']) {
    const i = await probe(videoPath(cwd, 'pasta', name));
    assert.deepEqual([i.width, i.height, i.fps, i.sampleRate], [1080, 1920, 30, 44100], name);
  }
  assert.equal((await probe(videoPath(cwd, 'pasta', 'full'))).width, 1920);
});

test('landscape clips fill the full frame: the default crop is the largest centred 16:9 area', async () => {
  const wide = resolveCrop(null, 1920, 1080, OUTPUTS.full);
  assert.deepEqual(wide, { left: 0, top: 0, width: 1920, height: 1080 });
  assert.deepEqual(resolveCrop(null, 1440, 1080, OUTPUTS.full), { left: 0, top: 135, width: 1440, height: 810 }); // 4:3 clip
  assert.deepEqual(resolveCrop(null, 3840, 1920, OUTPUTS.full), { left: 214, top: 0, width: 3412, height: 1920 }); // 2:1 clip
});

test('the plan check refuses a full video over 3:30, a swipe and a missing subject, and renders nothing', async () => {
  const { cwd, planFile, plan } = await fullFixture();
  const ok = seg('side', 's1.mp4', 0, 4);
  plan.outputs.full.music = false; // the clips' own sound: these tests are about the picture (music has its own tests, test/full-music.test.mjs)
  plan.outputs.full.segments = Array.from({ length: 53 }, () => ok); // 212s
  save(planFile, plan);
  let r = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'full' }, cwd }));
  assert.equal(r.code, 1);
  assert.match(r.out, /full: total 212\.0s is over the 210s limit/);
  plan.outputs.full.maxSeconds = 999; // the plan cannot lift it
  plan.outputs.full.music = false; // the clips' own sound: these tests are about the picture (music has its own tests, test/full-music.test.mjs)
  plan.outputs.full.segments = [ok, seg('top', 't1.mp4', 0, 2, { transition: 'swipe' }), { angle: 'top', file: 't1.mp4', start: 0, end: 2 }];
  save(planFile, plan);
  r = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'full' }, cwd }));
  assert.equal(r.code, 1);
  assert.match(r.out, /full segment 2: .*hard cuts only/);
  assert.match(r.out, /full segment 3: name its subject/);
  assert.ok(!fs.existsSync(path.join(cwd, 'output')), 'nothing was rendered');
});

test('--only refuses unknown outputs and names full; the usage names it too', async () => {
  const { cwd, planFile } = await fullFixture();
  const e = await video({ args: ['apply', planFile], flags: { only: 'trailer' }, cwd }).catch((x) => x.message);
  assert.match(e, /Unknown output\(s\): trailer\. Known: reel, story, full/);
  const e2 = await video({ args: ['apply', planFile], flags: { only: true }, cwd }).catch((x) => x.message);
  assert.match(e2, /--only=full/);
  const u = await video({ args: [], flags: {}, cwd }).catch((x) => x.message);
  assert.match(u, /--only=reel,story,full/);
  const n = await quiet(() => video({ args: ['plan', 'footage/Pasta', '--force'], flags: { force: true }, cwd }));
  assert.match(n.out, /outputs\.full\.segments/);
});

test('whole-frame cutting at 59.94fps never makes the full video longer than its plan', async () => {
  const { cwd, planFile, plan } = await fullFixture();
  plan.outputs.full.music = false; // the clips' own sound: these tests are about the picture (music has its own tests, test/full-music.test.mjs)
  plan.outputs.full.segments = [seg('side', 's1.mp4', 0, 2.01), seg('top', 't1.mp4', 0.3, 1.31), seg('side', 's1.mp4', 1, 2.0155), ...tail('side', 's1.mp4')];
  save(planFile, plan);
  const r = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'full' }, cwd }));
  assert.equal(r.code, 0, r.out);
  const planned = planDuration(plan.outputs.full.segments);
  const info = await probe(videoPath(cwd, 'pasta', 'full'));
  assert.ok(info.duration <= planned + 0.005, `${info.duration}s is over the planned ${planned}s`);
});

test('the full video\'s clip sound is as low and even as a reel without music', async () => {
  const { cwd, planFile, plan } = await fullFixture();
  plan.outputs.reel.segments = [seg('side', 's1.mp4', 0, 3)];
  plan.outputs.reel.music = false;
  plan.outputs.full.segments = [seg('side', 's1.mp4', 0, 3), seg('side', 's1.mp4', 0, 1), ...tail('side', 's1.mp4')];
  plan.outputs.full.captions = [{ text: 'Mix.', start: 3, end: 4 }];
  plan.outputs.full.music = false; // the clip sound only: no music question, and nothing is mixed in
  save(planFile, plan);
  const r = await quiet(() => video({ args: ['apply', planFile], flags: {}, cwd }));
  assert.equal(r.code, 0, r.out);
  const level = async (name) => {
    const { stderr } = await runFfmpeg(['-i', videoPath(cwd, 'pasta', name), '-vn', '-af', 'volumedetect', '-f', 'null', '-']);
    return Number(stderr.match(/mean_volume: (-?[\d.]+) dB/)[1]);
  };
  const [reel, full] = [await level('reel'), await level('full')];
  assert.ok(Math.abs(reel - full) < 2, `reel ${reel} dB, full ${full} dB`);
});

// Vertical clips in the full video: shown whole over blurred side bars, never a thin cropped strip.
async function sharpness(file, x0, x1) {
  const raw = path.join(path.dirname(file), `px-${x0}.gray`);
  const r = await runFfmpeg(['-y', '-ss', '2.5', '-i', file, '-frames:v', '1', '-vf', 'format=gray', '-f', 'rawvideo', raw]);
  assert.equal(r.code, 0, r.stderr);
  const px = fs.readFileSync(raw);
  const W = 1920;
  let sum = 0; let n = 0;
  for (let y = 0; y < 1080; y += 4) for (let x = x0; x < x1 - 1; x++) { sum += Math.abs(px[y * W + x + 1] - px[y * W + x]); n++; }
  return sum / n;
}

async function verticalFull(extra = {}) {
  const cwd = tmp();
  await clip(path.join(cwd, 'footage/Pasta/side/v1.mp4'), { w: 360, h: 640, secs: 3, noise: true });
  await quiet(() => video({ args: ['plan', 'footage/Pasta'], flags: {}, cwd }));
  const planFile = planPath(cwd, 'pasta');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  plan.outputs.full.music = false; // the clips' own sound: these tests are about the picture (music has its own tests, test/full-music.test.mjs)
  plan.outputs.full.segments = [seg('side', 'v1.mp4', 0, 2, extra), seg('side', 'v1.mp4', 0, 1, extra), ...tail('side', 'v1.mp4', 3, extra)];
  plan.outputs.full.title = 'Pasta';
  plan.outputs.full.captions = [...CAPTION];
  save(planFile, plan);
  const r = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'full' }, cwd }));
  return { r, file: videoPath(cwd, 'pasta', 'full') };
}

test('a vertical clip in full is shown whole in the middle of 1920x1080, with blurred bars at the sides', async () => {
  const { r, file } = await verticalFull();
  assert.equal(r.code, 0, r.out);
  const info = await probe(file);
  assert.deepEqual([info.width, info.height], [1920, 1080]);
  const centre = await sharpness(file, 700, 1200);
  const bar = await sharpness(file, 50, 550);
  assert.ok(centre > 4 * bar, `centre ${centre} vs bar ${bar}`);
  assert.ok(bar > 0, 'the bars show a blurred copy, not black');
});

test('a segment crop on a vertical clip in full is honoured: the cropped area is shown whole', async () => {
  const { r, file } = await verticalFull({ crop: { left: 0, top: 0, width: 360, height: 320 } });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual([(await probe(file)).width, (await probe(file)).height], [1920, 1080]);
  // The 9:8 crop is 1215px wide, so x 380..500 is picture here; with the whole 9:16 clip it would be bar.
  assert.ok(await sharpness(file, 400, 700) > 3 * await sharpness(file, 20, 320));
});

test('a vertical clip in the reel is still cropped, not barred', () => {
  assert.deepEqual(resolveCrop(null, 360, 640), { left: 0, top: 0, width: 360, height: 640 });
  assert.ok(!segmentArgs(seg('side', 'v1.mp4', 0, 2), { width: 360, height: 640 }, 'a.mp4', 'o.mp4').join(' ').includes('overlay'));
});

// Full video: steadied, graded and checked like the reel (#118).
async function wobbleFixture() {
  const cwd = tmp();
  const dir = path.join(cwd, 'footage/Pasta/side');
  fs.mkdirSync(dir, { recursive: true });
  const still = path.join(cwd, 'still.png');
  assert.equal((await runFfmpeg(['-y', '-f', 'lavfi', '-i', 'mandelbrot=size=960x540:start_scale=0.3:end_scale=0.3:end_pts=1', '-frames:v', '1', still])).code, 0);
  const wob = await runFfmpeg(['-y', '-loop', '1', '-framerate', '30', '-t', '3', '-i', still, '-vf', "crop=640:360:'160+12*sin(t*9)':'90+10*sin(t*13)'", '-c:v', 'libx264', '-pix_fmt', 'yuv420p', path.join(dir, 'a.mp4')]);
  assert.equal(wob.code, 0, wob.stderr);
  await clip(path.join(dir, 'b.mp4'), { w: 640, h: 360, secs: 3 });
  await quiet(() => video({ args: ['plan', 'footage/Pasta'], flags: {}, cwd }));
  const planFile = planPath(cwd, 'pasta');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  plan.outputs.full.title = 'Pasta';
  plan.outputs.full.captions = [...CAPTION];
  return { cwd, planFile, plan };
}

test('full: a shaky shot is steadied and listed, a tripod shot is left, "steady": false keeps it as filmed', async () => {
  const { cwd, planFile, plan } = await wobbleFixture();
  plan.outputs.full.music = false; // the clips' own sound: these tests are about the picture (music has its own tests, test/full-music.test.mjs)
  plan.outputs.full.segments = [seg('side', 'a.mp4', 0.5, 2.5), seg('side', 'b.mp4', 0, 1.5), ...tail('side', 'b.mp4', 3)];
  save(planFile, plan);
  let ap = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'full' }, cwd }));
  assert.equal(ap.code, 0, ap.out);
  const w = JSON.parse(ap.out)[0].written[0];
  assert.equal(w.steadied?.length, 1, ap.out);
  assert.equal(w.steadied[0].segment, 1);
  assert.ok(w.steadied[0].shakeAfter < w.steadied[0].shakeBefore * 0.9, JSON.stringify(w.steadied[0]));
  assert.equal(w.steadied[0].steady, w.steadied[0].shakeAfter <= STEADY.maxShake);
  plan.outputs.full.segments[0].steady = false;
  save(planFile, plan);
  ap = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'full' }, cwd }));
  assert.equal(JSON.parse(ap.out)[0].written[0].steadied, undefined, 'steady false keeps the shot as filmed');
});

test('full: parts are graded in the render, and frames --rendered makes a parts sheet timed at 59.94fps', async () => {
  const { cwd, planFile, plan } = await fullFixture();
  plan.outputs.full.music = false; // the clips' own sound: these tests are about the picture (music has its own tests, test/full-music.test.mjs)
  plan.outputs.full.segments = [seg('side', 's1.mp4', 0, 2), seg('top', 't1.mp4', 1, 3.5), ...tail('side', 's1.mp4')];
  plan.outputs.full.captions = [{ text: 'Mix.', start: 2, end: 4.4 }]; // on the second part's middle picture: no picture of its own
  save(planFile, plan);
  const ap = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'full' }, cwd }));
  assert.equal(ap.code, 0, ap.out);
  const fr = await quiet(() => video({ args: ['frames', planFile], flags: { rendered: true }, cwd }));
  assert.equal(fr.code, 0, fr.out);
  const e = JSON.parse(fr.out)[0].clips.find((c) => /full/.test(c.clip));
  assert.ok(fs.existsSync(path.join(cwd, e.partsSheet)));
  // After these two come the tail's parts and the closing scene's three pictures.
  // 2s = 119 frames at 59.94fps, middle frame 59 (0.98s); 2.5s = 149 frames, middle frame 119+74=193 (3.22s).
  assert.deepEqual(e.parts.slice(0, 2).map((x) => x.at), [0.98, 3.22]);
});

test('full: a part is graded like the reel, at 1920x1080 and 59.94fps', () => {
  const args = segmentArgs({ start: 0, end: 2 }, { width: 1920, height: 1080 }, 'in.mp4', 'out.mp4', { gamma: 1.1 }, {}, OUTPUTS.full);
  const vf = args[args.indexOf('-vf') + 1];
  assert.match(vf, /eq=contrast=1.08:saturation=1.2:gamma=1\.1,cas=/);
  assert.match(vf, /fps=60000\/1001/);
  assert.match(vf, /1920/);
});

// Review fixes for the full video.
test('full: sound effects are a plan problem, not silently dropped', () => {
  const plan = { clips: [{ angle: 'top', file: 'a.mp4', duration: 10, width: 1920, height: 1080 }], outputs: { full: { segments: [{ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 2 }, { angle: 'top', file: 'a.mp4', subject: 'food', start: 2, end: 5 }, { angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 10 }, { angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 4 }], title: 'Pasta', captions: [{ text: 'Step 1', start: 2, end: 4 }], sfx: [{ file: listSfx()[0], at: 1 }] } } };
  const problems = validatePlan(plan);
  assert.ok(problems.some((p) => /full: .*no sound effects/.test(p)), problems.join('\n'));
  plan.outputs.full.sfx = [];
  assert.deepEqual(validatePlan(plan), []);
});

test('full: an unknown clip and bad times stop the render and name the segment', async () => {
  const { cwd, planFile, plan } = await fullFixture();
  plan.outputs.full.music = false; // the clips' own sound: these tests are about the picture (music has its own tests, test/full-music.test.mjs)
  plan.outputs.full.segments = [seg('side', 'nope.mp4', 0, 2), seg('top', 't1.mp4', 3, 2)];
  save(planFile, plan);
  const r = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'full' }, cwd }));
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /full segment 1: clip side\/nope\.mp4 is not in the plan/);
  assert.match(r.out, /full segment 2: start and end must be numbers/);
  assert.ok(!fs.existsSync(videoPath(cwd, 'pasta', 'full')));
});

async function joltFixture(w, h, name) {
  const cwd = tmp();
  const file = path.join(cwd, 'f/r/side/a.mp4');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await runFfmpeg(['-y', '-f', 'lavfi', '-i', `testsrc2=size=${w}x${h}:rate=30:duration=3`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', file]);
  await quiet(() => video({ args: ['plan', 'f/r'], flags: {}, cwd }));
  const planFile = planPath(cwd, 'r');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  plan.outputs.full.title = 'Pasta';
  plan.outputs.full.captions = [...CAPTION];
  return { cwd, planFile, plan, name };
}

test('full: apply warns when a cut jolts, as it does for the reel', async () => {
  const { cwd, planFile, plan } = await joltFixture(1280, 720);
  plan.outputs.full.music = false; // the clips' own sound: these tests are about the picture (music has its own tests, test/full-music.test.mjs)
  plan.outputs.full.segments = [
    { angle: 'side', file: 'a.mp4', subject: 'pattern', start: 0, end: 2, crop: { left: 0, top: 0, width: 1216, height: 684 } },
    { angle: 'side', file: 'a.mp4', subject: 'pattern', start: 2, end: 3, crop: { left: 60, top: 30, width: 1216, height: 684 } },
    ...tail('side', 'a.mp4', 3, { subject: 'pattern', crop: { left: 60, top: 30, width: 1216, height: 684 } }),
  ];
  save(planFile, plan);
  const ap = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'full' }, cwd }));
  assert.equal(ap.code, 0, ap.out);
  const [r] = JSON.parse(ap.out);
  assert.match(r.written[0].shake?.[0] ?? '', /full segment 2 .*jolts/);
  assert.match(r.fixShake, /full/);
});

test('full: the jolt size for a vertical clip drawn whole is measured on screen, fitted by height', async () => {
  const { cwd, planFile, plan } = await joltFixture(360, 640);
  // Both parts are drawn whole between side bars: 1080px tall for 568 source pixels, so 30 source pixels are about 57px.
  plan.outputs.full.music = false; // the clips' own sound: these tests are about the picture (music has its own tests, test/full-music.test.mjs)
  plan.outputs.full.segments = [
    { angle: 'side', file: 'a.mp4', subject: 'pattern', start: 0, end: 2, crop: { left: 0, top: 0, width: 320, height: 568 } },
    { angle: 'side', file: 'a.mp4', subject: 'pattern', start: 2, end: 3, crop: { left: 30, top: 0, width: 320, height: 568 } },
    ...tail('side', 'a.mp4', 3, { subject: 'pattern', crop: { left: 30, top: 0, width: 320, height: 568 } }),
  ];
  save(planFile, plan);
  const ap = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'full' }, cwd }));
  assert.equal(ap.code, 0, ap.out);
  const msg = JSON.parse(ap.out)[0].written[0].shake?.[0] ?? '';
  const px = Number(/about (\d+)px/.exec(msg)?.[1]);
  assert.ok(px >= 40 && px <= 80, msg);
});

test('full: a vertical clip drawn whole reports its shake at the size it is shown, so before and after compare', async () => {
  const wob = async (w, h) => {
    const cwd = tmp();
    const dir = path.join(cwd, 'footage/Pasta/side');
    fs.mkdirSync(dir, { recursive: true });
    const still = path.join(cwd, 'still.png');
    assert.equal((await runFfmpeg(['-y', '-f', 'lavfi', '-i', 'mandelbrot=size=1280x1280:start_scale=0.3:end_scale=0.3:end_pts=1', '-frames:v', '1', still])).code, 0);
    const r = await runFfmpeg(['-y', '-loop', '1', '-framerate', '30', '-t', '3', '-i', still, '-vf', `crop=${w}:${h}:'(1280-${w})/2+12*sin(t*9)':'(1280-${h})/2+10*sin(t*13)'`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', path.join(dir, 'a.mp4')]);
    assert.equal(r.code, 0, r.stderr);
    await quiet(() => video({ args: ['plan', 'footage/Pasta'], flags: {}, cwd }));
    const planFile = planPath(cwd, 'pasta');
    const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
    plan.outputs.full.music = false; // the clips' own sound: these tests are about the picture (music has its own tests, test/full-music.test.mjs)
    plan.outputs.full.segments = [seg('side', 'a.mp4', 0.5, 2.5), seg('side', 'a.mp4', 0, 1), ...tail('side', 'a.mp4', 3)];
    plan.outputs.full.title = 'Pasta';
    plan.outputs.full.captions = [...CAPTION];
    save(planFile, plan);
    const ap = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'full' }, cwd }));
    assert.equal(ap.code, 0, ap.out);
    return JSON.parse(ap.out)[0].written[0].steadied?.[0];
  };
  const wide = await wob(640, 360); // fitted by width: 3x
  const tall = await wob(360, 640); // fitted by height: 1080/640 = 1.69x, not 1920/360 = 5.3x
  assert.ok(wide && tall, 'both wobbles are steadied');
  assert.ok(tall.shakeBefore < wide.shakeBefore, `vertical ${tall.shakeBefore}px vs landscape ${wide.shakeBefore}px`);
});

// --- Short videos: the complete video and the video without sounds, one render, one version (#156) ---

async function shortPlan(cwd, slug = 'toast') {
  await clip(path.join(cwd, `footage/${slug}/top/a.mp4`), { secs: 4, audio: true });
  await quiet(() => video({ args: ['plan', `footage/${slug}`], flags: {}, cwd }));
  const planFile = planPath(cwd, slug);
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  const segs = [{ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 2 }];
  plan.outputs.reel.segments = segs;
  plan.outputs.story.segments = segs;
  const save = () => fs.writeFileSync(planFile, JSON.stringify(plan));
  return { plan, planFile, save };
}

test('one render writes the complete and the without-sounds video of each type into one version, with the agreed names', async () => {
  const cwd = tmp();
  const { plan, planFile, save } = await shortPlan(cwd);
  plan.outputs.reel.music = listMusic()[0];
  plan.outputs.story.music = listMusic()[1];
  plan.outputs.story.voiceover = false;
  save();
  const ap = await quiet(() => video({ args: ['apply', planFile], flags: {}, cwd }));
  assert.equal(ap.code, 0, ap.out);
  const res = JSON.parse(ap.out)[0];
  for (const name of ['reel', 'story']) {
    assert.deepEqual(fs.readdirSync(videoDir(cwd, 'toast', name, 1)).sort(), ['assets', `toast-${name}-wo-sounds.mp4`, `toast-${name}.mp4`]);
    assert.ok(!fs.existsSync(videoDir(cwd, 'toast', name, 2)));
    assert.equal((await probe(videoPath(cwd, 'toast', name))).hasAudio, true, `${name} complete has its music`);
    const wo = await probe(woPath(cwd, 'toast', name));
    assert.equal(wo.hasAudio, false, `${name} without sounds has no music (the clips' own sound is muted by default)`);
    assert.equal(wo.width, 1080);
    assert.equal(wo.height, 1920);
  }
  const reel = res.written.find((w) => w.output === 'reel');
  assert.equal(reel.version, 'v-1');
  assert.match(reel.file, /toast-reel\.mp4$/);
  assert.match(reel.withoutSounds, /toast-reel-wo-sounds\.mp4$/);
});

test('the complete reel waits for music and the complete story for a voice-over, the one without sounds does not', async () => {
  const cwd = tmp();
  const { plan, planFile, save } = await shortPlan(cwd);
  save();
  const ap = await quiet(() => video({ args: ['apply', planFile], flags: {}, cwd }));
  const res = JSON.parse(ap.out)[0];
  assert.equal(ap.code, 0, ap.out);
  for (const name of ['reel', 'story']) {
    assert.ok(!fs.existsSync(videoPath(cwd, 'toast', name)), `no complete ${name} yet`);
    assert.ok(fs.existsSync(woPath(cwd, 'toast', name)), `${name} without sounds is made`);
  }
  assert.match(res.askUser, /No music yet on: reel/);
  assert.match(res.askUser, /voice-over/);
  assert.deepEqual(res.waiting.map((w) => w.output), ['reel', 'story']);
  assert.deepEqual(res.written.map((w) => [w.output, w.file ?? null]), [['reel', null], ['story', null]]);
  // The editor says "no music" on the reel on purpose: the complete reel is made, in the same version.
  plan.outputs.reel.music = false;
  save();
  const again = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'reel' }, cwd }));
  assert.equal(again.code, 0, again.out);
  assert.ok(fs.existsSync(videoPath(cwd, 'toast', 'reel', 1)));
  assert.ok(!fs.existsSync(videoDir(cwd, 'toast', 'reel', 2)), 'a version that only waited for audio is completed in place');
  assert.ok(!fs.existsSync(videoPath(cwd, 'toast', 'story')));
});

test('a revision makes a new version with both videos; --in-place re-renders the newest version and leaves no failed one', async () => {
  const cwd = tmp();
  const { plan, planFile, save } = await shortPlan(cwd);
  plan.outputs.reel.music = listMusic()[0];
  save();
  await quiet(() => video({ args: ['apply', planFile], flags: { only: 'reel' }, cwd }));
  const first = fs.statSync(videoPath(cwd, 'toast', 'reel', 1)).mtimeMs;
  // The editor asks for a change: v-2 holds both files again, v-1 is kept.
  await new Promise((r) => setTimeout(r, 20));
  const rev = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'reel' }, cwd }));
  assert.equal(rev.code, 0, rev.out);
  assert.deepEqual(fs.readdirSync(videoDir(cwd, 'toast', 'reel', 2)).sort(), ['assets', 'toast-reel-wo-sounds.mp4', 'toast-reel.mp4']);
  assert.equal(fs.statSync(videoPath(cwd, 'toast', 'reel', 1)).mtimeMs, first);
  // The agent's own check found a problem: fix it in place, no v-3.
  const fix = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'reel', 'in-place': true }, cwd }));
  assert.equal(fix.code, 0, fix.out);
  assert.equal(JSON.parse(fix.out)[0].written[0].version, 'v-2');
  assert.ok(!fs.existsSync(videoDir(cwd, 'toast', 'reel', 3)));
  assert.ok(fs.statSync(videoPath(cwd, 'toast', 'reel', 2)).mtimeMs > first);
  // A failed in-place render keeps the good files.
  const bad = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  bad.outputs.story.voiceover = 'voiceover-missing.mp3';
  fs.writeFileSync(planFile, JSON.stringify(bad));
  const fail = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'story', 'in-place': true }, cwd }));
  assert.equal(fail.code, 1);
  assert.ok(!fs.existsSync(videoDir(cwd, 'toast', 'story', 1)), 'a failed render leaves no version');
  assert.ok(fs.existsSync(videoPath(cwd, 'toast', 'reel', 2)));
});

test('--in-place without a version yet makes version one', async () => {
  const cwd = tmp();
  const { plan, planFile, save } = await shortPlan(cwd);
  plan.outputs.reel.music = listMusic()[0];
  save();
  const r = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'reel', 'in-place': true }, cwd }));
  assert.equal(r.code, 0, r.out);
  assert.ok(fs.existsSync(videoPath(cwd, 'toast', 'reel', 1)));
});

test('a story whose voice-over is a file is complete; the full video has the same pair of files', async () => {
  const cwd = tmp();
  const { plan, planFile, save } = await shortPlan(cwd);
  const vo = await runFfmpeg(['-y', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=2', '-c:a', 'aac', path.join(cwd, 'footage/toast/voiceover.m4a')]);
  assert.equal(vo.code, 0, vo.stderr);
  plan.outputs.story.voiceover = 'voiceover.m4a';
  plan.outputs.full.music = false; // the clips' own sound: these tests are about the picture (music has its own tests, test/full-music.test.mjs)
  plan.outputs.full.segments = [{ angle: 'top', file: 'a.mp4', subject: 'food', start: 0, end: 2 }, { angle: 'top', file: 'a.mp4', subject: 'food', start: 2, end: 3 }, ...tail('top', 'a.mp4', 2)];
  plan.outputs.full.title = 'Toast';
  plan.outputs.full.captions = [{ text: 'Mix.', start: 2, end: 3 }];
  save();
  const ap = await quiet(() => video({ args: ['apply', planFile], flags: { only: 'story,full' }, cwd }));
  assert.equal(ap.code, 0, ap.out);
  assert.equal((await probe(videoPath(cwd, 'toast', 'story'))).hasAudio, true);
  assert.equal((await probe(woPath(cwd, 'toast', 'story'))).hasAudio, false, 'the voice-over is not in the video without sounds');
  assert.deepEqual(fs.readdirSync(videoDir(cwd, 'toast', 'full', 1)).sort(), ['assets', 'toast-full-wo-sounds.mp4', 'toast-full.mp4']);
});
