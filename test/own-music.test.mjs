import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runFfmpeg } from '../src/video/ffmpeg.mjs';
import video from '../src/commands/video.mjs';
import { IGNORED } from '../src/commands/init.mjs';

// The editor's own track lives in music/ in the work folder, outside the package, so it survives an update.

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-om-'));
const planPath = (cwd) => path.join(cwd, 'projects', 'pasta', 'videos', 'cut-plan.json');

async function quiet(fn) {
  const log = console.log;
  let out = '';
  console.log = (s) => { out += s; };
  try { return { code: await fn(), out }; } finally { console.log = log; }
}

async function ffmpeg(args) {
  const r = await runFfmpeg(args);
  assert.equal(r.code, 0, r.stderr);
}

const track = (file, seconds) => ffmpeg(['-y', '-f', 'lavfi', '-i', `sine=frequency=1000:duration=${seconds}`, '-c:a', 'aac', file]);

/** A 17s full video and a 2s reel, and the editor's track in music/ of the work folder. */
async function fixture(trackName = 'mine.m4a') {
  const cwd = tmp();
  fs.mkdirSync(path.join(cwd, 'footage/Pasta/side'), { recursive: true });
  await ffmpeg(['-y', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=30:duration=2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', path.join(cwd, 'footage/Pasta/side/s1.mp4')]);
  await quiet(() => video({ args: ['plan', 'footage/Pasta'], flags: {}, cwd }));
  fs.mkdirSync(path.join(cwd, 'music'));
  await track(path.join(cwd, 'music', trackName), 20);
  const plan = JSON.parse(fs.readFileSync(planPath(cwd), 'utf8'));
  const segments = [{ angle: 'side', file: 's1.mp4', subject: 'food', start: 0, end: 2 }];
  plan.outputs.reel.segments = segments;
  // The full video opens with 2s under its title box, so its caption needs a second shot.
  // The 14s after them are the room for the closing scene.
  plan.outputs.full.segments = [...segments, { ...segments[0], end: 1 }, ...Array(7).fill(segments[0])];
  plan.outputs.full.title = 'Pasta';
  plan.outputs.full.captions = [{ text: 'Mix.', start: 2, end: 2.9 }];
  plan.outputs.full.music = plan.outputs.reel.music = trackName;
  return { cwd, plan };
}

const apply = async (cwd, plan, only) => {
  fs.writeFileSync(planPath(cwd), JSON.stringify(plan));
  const r = await quiet(() => video({ args: ['apply', planPath(cwd)], flags: { only }, cwd }));
  return { code: r.code, res: JSON.parse(r.out)[0] };
};

test('a track in the work folder\'s music/ is used, kept with the version, and gets no licence warning', async () => {
  // Named like a bundled track, to show the editor's file wins and is still treated as their own.
  const { cwd, plan } = await fixture('lazy-river.m4a');
  for (const name of ['full', 'reel']) {
    const { code, res } = await apply(cwd, plan, name);
    assert.equal(code, 0, JSON.stringify(res));
    assert.equal(res.written[0].music, 'lazy-river.m4a');
    assert.equal(res.written[0].licence, undefined);
    const kept = path.join(cwd, 'output/pasta/videos', name, 'v-1/assets/music-lazy-river.m4a');
    assert.equal(fs.statSync(kept).size, fs.statSync(path.join(cwd, 'music/lazy-river.m4a')).size);
  }
});

test('the music question and an unknown track both point at music/ in the work folder', async () => {
  const { cwd, plan } = await fixture();
  plan.outputs.full.music = null;
  const asked = await apply(cwd, plan, 'full');
  assert.match(asked.res.askUser, /copy it into music\/ in the work folder/);
  plan.outputs.full.music = 'nope.m4a';
  const refused = await apply(cwd, plan, 'full');
  assert.match(refused.res.problems.join(' '), /is not in music\/ in the work folder/);
});

test('init keeps music/ out of git', () => {
  assert.ok(IGNORED.includes('/music/'));
});
