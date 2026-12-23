import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runFfmpeg, probe } from '../src/video/ffmpeg.mjs';
import video from '../src/commands/video.mjs';

// Music on the full video (ADR 0031, ticket 134), tested through `cirg video` on small generated clips and small generated
// tracks. CIRG_MUSIC_DIR points the tool at a folder of generated tracks (with the README table the bundled folder has), so
// no test ever depends on, or writes into, the bundled music.

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-fm-'));
const planPath = (cwd) => path.join(cwd, 'projects', 'pasta', 'videos', 'cut-plan.json');
const fullFile = (cwd) => path.join(cwd, 'output', 'pasta', 'videos', 'full', 'v-1', 'pasta-full.mp4');
const silentFile = (cwd) => path.join(path.dirname(fullFile(cwd)), 'pasta-full-wo-sounds.mp4');
const seg = (angle, file, start, end) => ({ angle, file, subject: 'food', start, end });

async function quiet(fn) {
  const log = console.log;
  let out = '';
  console.log = (s) => { out += s; };
  try { return { code: await fn(), out }; } finally { console.log = log; }
}

async function ffmpeg(args) {
  const r = await runFfmpeg(args);
  assert.equal(r.code, 0, r.stderr);
  return r;
}

/** 13s more, the room for the closing scene (test/full-closing.test.mjs). */
const TAIL = [seg('side', 's1.mp4', 0, 4), seg('side', 's1.mp4', 0, 4), seg('side', 's1.mp4', 0, 4), seg('side', 's1.mp4', 0, 1)];
/** A track of one steady quiet tone (1 kHz, well apart from the clips' 440 Hz), so the tests can tell music from clip sound. */
const track = (file, seconds) => ffmpeg(['-y', '-f', 'lavfi', '-i', `sine=frequency=1000:duration=${seconds}:sample_rate=44100`, '-af', 'volume=0.05', '-c:a', 'aac', file]);

/** A music folder like the bundled one: tracks and a README table. `mine.m4a` is the editor's own track (not in the table). */
async function musicFolder() {
  const dir = tmp();
  const tracks = { 'long-a.m4a': 28, 'long-b.m4a': 26, 'xmas.m4a': 27, 'short.m4a': 5, 'mine.m4a': 28 };
  for (const [name, seconds] of Object.entries(tracks)) await track(path.join(dir, name), seconds);
  fs.writeFileSync(path.join(dir, 'README.md'), [
    '# Music', '',
    '| File | Title | Length | Note |', '| --- | --- | --- | --- |',
    '| `long-a.m4a` | Long A | 0:28 |  |',
    '| `long-b.m4a` | Long B | 0:26 |  |',
    '| `xmas.m4a` | Xmas Song | 0:27 | Christmas / winter only |',
    '| `short.m4a` | Short One | 0:05 |  |', '',
  ].join('\n'));
  return dir;
}

/** A recipe with a side clip (a loud 440 Hz tone as its own sound) and a top clip; the full video is 8s of both (`secs`) and the 13s of TAIL. */
async function fixture({ secs = 8 } = {}) {
  const cwd = tmp();
  const clip = (file, audio) => ffmpeg(['-y', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=30:duration=4', ...(audio ? ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=4'] : []), '-pix_fmt', 'yuv420p', '-c:v', 'libx264', ...(audio ? ['-c:a', 'aac'] : []), file]);
  for (const [dir, name, audio] of [['side', 's1.mp4', true], ['top', 't1.mp4', false]]) {
    fs.mkdirSync(path.join(cwd, 'footage/Pasta', dir), { recursive: true });
    await clip(path.join(cwd, 'footage/Pasta', dir, name), audio);
  }
  await quiet(() => video({ args: ['plan', 'footage/Pasta'], flags: {}, cwd }));
  const plan = JSON.parse(fs.readFileSync(planPath(cwd), 'utf8'));
  plan.outputs.full.title = 'Pasta';
  plan.outputs.full.segments = [...(secs === 8 ? [seg('side', 's1.mp4', 0, 4), seg('top', 't1.mp4', 0, 4)] : [seg('side', 's1.mp4', 0, 2), seg('side', 's1.mp4', 2, secs)]), ...TAIL];
  plan.outputs.full.captions = [{ text: 'Mix.', start: secs / 2, end: secs / 2 + 1 }]; // a full video always has captions, after its first segment
  return { cwd, plan };
}

const apply = async (cwd, plan, only = 'full') => {
  fs.writeFileSync(planPath(cwd), JSON.stringify(plan));
  const r = await quiet(() => video({ args: ['apply', planPath(cwd)], flags: only ? { only } : {}, cwd }));
  return { code: r.code, res: JSON.parse(r.out)[0] };
};

const withMusicFolder = async (dir, fn) => {
  const before = process.env.CIRG_MUSIC_DIR;
  process.env.CIRG_MUSIC_DIR = dir;
  try { return await fn(); } finally { if (before === undefined) delete process.env.CIRG_MUSIC_DIR; else process.env.CIRG_MUSIC_DIR = before; }
};

// Two narrow band-pass filters in a row: the loud 1 kHz music must not leak into the 440 Hz band the clip sound would sit in.
const TONE_440 = 'bandpass=f=440:width_type=h:w=30,bandpass=f=440:width_type=h:w=30';
const TONE_1000 = 'bandpass=f=1000:width_type=h:w=30,bandpass=f=1000:width_type=h:w=30';

/** Integrated loudness (LUFS) of a stretch of the file's sound. */
async function lufs(file, { from = 0, seconds = null, filter = '' } = {}) {
  const { stderr } = await ffmpeg(['-ss', String(from), ...(seconds ? ['-t', String(seconds)] : []), '-i', file, '-vn', '-af', `${filter}${filter ? ',' : ''}ebur128`, '-f', 'null', '-']);
  return Number([...stderr.matchAll(/\bI:\s+(-?[\d.]+) LUFS/g)].pop()[1]);
}
/** Mean level (dB) of a stretch of the file's sound, optionally after a filter. */
async function meanDb(file, { from = 0, seconds = null, filter = '' } = {}) {
  const { stderr } = await ffmpeg(['-ss', String(from), ...(seconds ? ['-t', String(seconds)] : []), '-i', file, '-vn', '-af', `${filter}${filter ? ',' : ''}volumedetect`, '-f', 'null', '-']);
  return Number(stderr.match(/mean_volume: (-?[\d.]+) dB/)[1]);
}

// One render shared by the checks of a finished full video with a bundled track.
let rendered;
async function withBundledTrack() {
  rendered ??= (async () => {
    const music = await musicFolder();
    const { cwd, plan } = await fixture();
    plan.outputs.full.music = 'long-a.m4a';
    const out = await withMusicFolder(music, () => apply(cwd, plan));
    return { cwd, music, ...out };
  })();
  return rendered;
}

test('the music loudness limit is -6 on the full video (-8 is rendered at -8) and stays -10 on the reel and story', async () => {
  const music = await musicFolder();
  const { cwd, plan } = await fixture({ secs: 4 });
  plan.outputs.reel.segments = plan.outputs.story.segments = [seg('side', 's1.mp4', 0, 2)];
  plan.outputs.reel.music = plan.outputs.story.music = 'long-a.m4a';
  plan.outputs.reel.musicLoudness = plan.outputs.story.musicLoudness = -8;
  plan.outputs.full.music = 'long-a.m4a';
  plan.outputs.full.musicLoudness = -4;
  const refused = await withMusicFolder(music, () => apply(cwd, plan, null));
  const problems = refused.res.problems.join(' | ');
  assert.equal(refused.code, 1);
  assert.match(problems, /full: musicLoudness must be a number between -60 and -6/);
  assert.match(problems, /reel: musicLoudness must be a number between -60 and -10/);
  assert.match(problems, /story: musicLoudness must be a number between -60 and -10/);
  assert.ok(!fs.existsSync(path.join(cwd, 'output')), 'nothing is rendered');
  plan.outputs.full.musicLoudness = -8;
  const loud = await withMusicFolder(music, () => apply(cwd, plan));
  assert.equal(loud.code, 0, JSON.stringify(loud.res));
  const level = await lufs(fullFile(cwd));
  assert.ok(level > -9.5 && level < -6.5, `integrated loudness ${level} LUFS`);
});

test('full with music: about -10 LUFS, 48 kHz, no clip sound heard, fades in and out', async () => {
  const { cwd, code, res } = await withBundledTrack();
  assert.equal(code, 0, JSON.stringify(res));
  const file = fullFile(cwd);
  const info = await probe(file);
  assert.equal(info.sampleRate, 48000);
  assert.ok(info.hasAudio);
  assert.ok(info.duration > 20.8 && info.duration < 21.1, `duration ${info.duration}`);
  const loud = await lufs(file);
  assert.ok(loud > -11.5 && loud < -8.5, `integrated loudness ${loud} LUFS`);
  // The side clip's own sound is a loud 440 Hz tone; the music is a 1 kHz tone. In the finished video 440 Hz is gone.
  const music = await meanDb(file, { from: 2, seconds: 4, filter: TONE_1000 });
  const clipTone = await meanDb(file, { from: 2, seconds: 1.5, filter: TONE_440 });
  assert.ok(music - clipTone > 30, `music ${music} dB, clip tone ${clipTone} dB`);
  // Fade in over the first second, fade out over the last 2 to 3.
  const middle = await meanDb(file, { from: 3, seconds: 0.5 });
  const start = await meanDb(file, { from: 0, seconds: 0.25 });
  const end = await meanDb(file, { from: info.duration - 0.4, seconds: 0.35 });
  assert.ok(middle - start > 6, `start ${start} dB, middle ${middle} dB`);
  assert.ok(middle - end > 10, `end ${end} dB, middle ${middle} dB`);
});

test('a segment that says sound: true still plays no clip sound under the full video\'s music', async () => {
  const music = await musicFolder();
  const { cwd, plan } = await fixture();
  plan.outputs.full.segments = [{ ...seg('side', 's1.mp4', 0, 4), sound: true }, seg('top', 't1.mp4', 0, 4), ...TAIL];
  plan.outputs.full.music = 'long-a.m4a';
  const { code, res } = await withMusicFolder(music, () => apply(cwd, plan));
  assert.equal(code, 0, JSON.stringify(res));
  const clipTone = await meanDb(fullFile(cwd), { from: 1, seconds: 1.5, filter: TONE_440 });
  assert.ok(clipTone < -60, `the clip tone is heard at ${clipTone} dB`);
});

test('a track shorter than the video is refused with both lengths named, and nothing is rendered', async () => {
  const music = await musicFolder();
  const { cwd, plan } = await fixture(); // 21s of video, the track is 5s
  plan.outputs.full.music = 'short.m4a';
  const { code, res } = await withMusicFolder(music, () => apply(cwd, plan));
  assert.equal(code, 1);
  assert.equal(res.ok, false);
  assert.match(res.problems.join(' '), /full: music "short\.m4a" is 5\.0s, shorter than the video \(21\.0s\)/);
  assert.match(res.problems.join(' '), /never looped/);
  assert.ok(!fs.existsSync(path.join(cwd, 'output')), 'nothing is rendered');
});

test('music false keeps version one\'s sound: the clips\' own, low and even, with no question', async () => {
  const { cwd, plan } = await fixture();
  plan.outputs.full.music = false;
  const { code, res } = await apply(cwd, plan);
  assert.equal(code, 0, JSON.stringify(res));
  assert.equal(res.askUser, undefined);
  assert.equal(res.musicChoices, undefined);
  const file = fullFile(cwd);
  assert.equal((await probe(file)).sampleRate, 48000);
  const level = await lufs(file, { seconds: 4 });
  assert.ok(level < -18 && level > -30, `the clip sound is at ${level} LUFS (version one: low and even, about -24)`);
  assert.equal(res.written[0].licence, undefined, 'no track, no licence line');
});

test('with no music set, apply lists only the bundled tracks long enough for the video, with the licence warning, and makes only the video without sounds', async () => {
  const music = await musicFolder();
  const { cwd, plan } = await fixture(); // 21s: long-a (28s), long-b (26s) and xmas (27s) fit; short (5s) does not; mine is not a bundled track
  const { code, res } = await withMusicFolder(music, () => apply(cwd, plan));
  assert.equal(code, 0, JSON.stringify(res));
  assert.equal(res.written[0].file, undefined, 'the complete video waits for its music');
  assert.match(res.written[0].withoutSounds, /pasta-full-wo-sounds\.mp4$/);
  assert.match(res.askUser, /without sounds is/i);
  assert.ok(fs.existsSync(silentFile(cwd)) && !fs.existsSync(fullFile(cwd)));
  assert.deepEqual(res.waiting, [{ output: 'full', reason: 'the full video has no music yet' }]);
  const { tracks, videoSeconds, licence } = res.musicChoices;
  assert.equal(videoSeconds, 21);
  assert.deepEqual(tracks.map((t) => t.file), ['long-a.m4a', 'long-b.m4a', 'xmas.m4a']);
  assert.deepEqual(tracks.map((t) => [t.title, t.length, t.note]), [['Long A', '0:28', ''], ['Long B', '0:26', ''], ['Xmas Song', '0:27', 'Christmas / winter only']]);
  assert.match(licence, /licence for YouTube is not recorded/i);
  assert.match(res.askUser, /licence for YouTube is not recorded/i);
  assert.match(res.askUser, /long-a\.m4a/);
  assert.match(res.askUser, /own track/i);
  assert.match(res.askUser, /clip sound/i);
});

test('when no bundled track is long enough, the ask says so and offers the editor\'s own track or the clip sound only', async () => {
  const music = await musicFolder();
  const { cwd, plan } = await fixture();
  plan.outputs.full.segments = [seg('side', 's1.mp4', 0, 4), seg('top', 't1.mp4', 0, 4), seg('side', 's1.mp4', 0, 4), seg('top', 't1.mp4', 0, 4), ...TAIL]; // 29s, longer than every track
  const { code, res } = await withMusicFolder(music, () => apply(cwd, plan));
  assert.equal(code, 0, JSON.stringify(res));
  assert.deepEqual(res.musicChoices.tracks, []);
  assert.match(res.askUser, /No bundled track is long enough/i);
  assert.match(res.askUser, /own track/i);
  assert.match(res.askUser, /clip sound only/i);
});

test('the licence line comes with the written video for a bundled track, and not for the editor\'s own track', async () => {
  const { res } = await withBundledTrack();
  assert.match(res.written[0].licence, /licence for YouTube is not recorded/i);
  assert.equal(res.written[0].music, 'long-a.m4a');
  const music = await musicFolder();
  const { cwd, plan } = await fixture({ secs: 4 });
  plan.outputs.full.music = 'mine.m4a';
  const own = await withMusicFolder(music, () => apply(cwd, plan));
  assert.equal(own.code, 0, JSON.stringify(own.res));
  assert.equal(own.res.written[0].music, 'mine.m4a');
  assert.equal(own.res.written[0].licence, undefined);
  assert.equal(own.res.askUser, undefined);
});

test('one render makes the complete full video and a silent one with the same picture, in one version', async () => {
  const music = await musicFolder();
  for (const choice of ['long-a.m4a', false]) {
    const { cwd, plan } = await fixture();
    plan.outputs.full.music = choice;
    plan.outputs.full.segments[0].sound = true; // even a part that asks for its clip sound is silent here
    const { code, res } = await withMusicFolder(music, () => apply(cwd, plan));
    assert.equal(code, 0, JSON.stringify(res));
    assert.match(res.written[0].file, /pasta-full\.mp4$/);
    assert.match(res.written[0].withoutSounds, /pasta-full-wo-sounds\.mp4$/);
    const [complete, silent] = [await probe(fullFile(cwd)), await probe(silentFile(cwd))];
    assert.equal(complete.hasAudio, true);
    assert.equal(silent.hasAudio, false, 'no music and no clip sound');
    assert.deepEqual([silent.width, silent.height], [complete.width, complete.height]);
    assert.ok(Math.abs(silent.duration - complete.duration) < 0.05);
  }
});

test('choosing the music later completes the same version; a version with an old full.mp4 is left alone', async () => {
  const music = await musicFolder();
  const { cwd, plan } = await fixture();
  await withMusicFolder(music, () => apply(cwd, plan));
  plan.outputs.full.music = 'long-a.m4a';
  const done = await withMusicFolder(music, () => apply(cwd, plan));
  assert.equal(done.res.written[0].version, 'v-1', JSON.stringify(done.res));
  assert.ok(fs.existsSync(fullFile(cwd)) && fs.existsSync(silentFile(cwd)));
  fs.renameSync(fullFile(cwd), path.join(path.dirname(fullFile(cwd)), 'full.mp4'));
  const next = await withMusicFolder(music, () => apply(cwd, plan));
  assert.equal(next.res.written[0].version, 'v-2', 'an old finished version is never overwritten');
});

/** A checksum of the picture's packets: equal only when the picture was not encoded again. */
async function pictureSum(file) {
  const out = path.join(tmp(), 'picture.md5');
  await ffmpeg(['-i', file, '-map', '0:v', '-c', 'copy', '-f', 'md5', out]);
  return fs.readFileSync(out, 'utf8');
}
const made = (file) => fs.statSync(file).mtimeMs;
const cutParts = (cwd) => path.join(path.dirname(fullFile(cwd)), 'assets', 'clips', 'part-001.mp4');

test('choosing the music later adds it to the picture already rendered: no clip is cut again', async () => {
  const music = await musicFolder();
  const { cwd, plan } = await fixture();
  const first = await withMusicFolder(music, () => apply(cwd, plan));
  const before = [made(silentFile(cwd)), made(cutParts(cwd))];
  plan.outputs.full.music = 'long-a.m4a';
  const { code, res } = await withMusicFolder(music, () => apply(cwd, plan));
  assert.equal(code, 0, JSON.stringify(res));
  assert.deepEqual([made(silentFile(cwd)), made(cutParts(cwd))], before, 'neither the silent video nor the parts are made again');
  assert.match(res.written[0].withoutSounds, /pasta-full-wo-sounds\.mp4$/);
  assert.equal(res.written[0].seconds, first.res.written[0].seconds);
  assert.equal(await pictureSum(fullFile(cwd)), await pictureSum(silentFile(cwd)));
  const info = await probe(fullFile(cwd));
  assert.ok(info.hasAudio && info.duration > 20.8 && info.duration < 21.1, `duration ${info.duration}`);
});

test('a picture changed between the two applies is rendered again', async () => {
  const music = await musicFolder();
  for (const change of [
    (plan) => { plan.outputs.full.captions[0].text = 'Stir.'; },
    (plan) => { plan.outputs.full.segments[1].start = 0.5; },
    (plan, cwd) => fs.utimesSync(path.join(cwd, 'footage/Pasta/side/s1.mp4'), new Date(), new Date(Date.now() + 5000)),
    (plan, cwd) => fs.utimesSync(silentFile(cwd), new Date(), new Date(Date.now() + 5000)), // saved over by the editor
    (plan, cwd) => fs.writeFileSync(path.join(path.dirname(fullFile(cwd)), 'assets', 'picture.json'), '{"key":'), // cut off
  ]) {
    const { cwd, plan } = await fixture();
    await withMusicFolder(music, () => apply(cwd, plan));
    const before = made(cutParts(cwd));
    change(plan, cwd);
    plan.outputs.full.music = 'long-a.m4a';
    const { code, res } = await withMusicFolder(music, () => apply(cwd, plan));
    assert.equal(code, 0, JSON.stringify(res));
    assert.notEqual(made(cutParts(cwd)), before, String(change));
  }
});

test('a peaky track still comes out at about -10 LUFS on the full video, under full scale', async () => {
  const music = await musicFolder();
  // A quiet tone with short loud clicks: there is little room between its loudness and its peaks.
  await ffmpeg(['-y', '-f', 'lavfi', '-i', "aevalsrc='0.06*sin(2*PI*1000*t)+0.9*sin(2*PI*3000*t)*lt(mod(t,0.5),0.0005)':d=28:s=44100", '-c:a', 'aac', path.join(music, 'peaky.m4a')]);
  const { cwd, plan } = await fixture();
  plan.outputs.full.music = 'peaky.m4a';
  const { code, res } = await withMusicFolder(music, () => apply(cwd, plan));
  assert.equal(code, 0, JSON.stringify(res));
  const level = await lufs(fullFile(cwd), { from: 1, seconds: 5 });
  assert.ok(Math.abs(level + 10) < 0.7, `${level} LUFS`);
  const { stderr } = await ffmpeg(['-i', fullFile(cwd), '-vn', '-af', 'volumedetect', '-f', 'null', '-']);
  assert.ok(Number(stderr.match(/max_volume: (-?[\d.]+) dB/)[1]) < 0, 'no clipping');
});
