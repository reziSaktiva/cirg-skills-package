import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runFfmpeg, probe } from '../src/video/ffmpeg.mjs';
import video from '../src/commands/video.mjs';

// The full video's opening scene and logo (ADR 0037, ticket 179), tested through `cirg video` on small generated clips. The
// clips are a flat dark grey, so every pink pixel is the title box and every bright or orange pixel is text or the logo.

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-fo-'));
const planPath = (cwd) => path.join(cwd, 'projects', 'pasta', 'videos', 'cut-plan.json');
const versionDir = (cwd) => path.join(cwd, 'output', 'pasta', 'videos', 'full', 'v-1');
const fullFile = (cwd) => path.join(versionDir(cwd), 'pasta-full.mp4');
const silentFile = (cwd) => path.join(versionDir(cwd), 'pasta-full-wo-sounds.mp4');
const seg = (start, end) => ({ angle: 'side', file: 's1.mp4', subject: 'food', start, end });
const cap = (text, start, end) => ({ text, start, end });
/** 13s more, the room for the closing scene (test/full-closing.test.mjs). */
const TAIL = [seg(0, 4), seg(0, 4), seg(0, 4), seg(0, 1)];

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

/** A full video of two shots (2.5s and 2s) and the closing scene's room, with a title, and a caption on the second shot. */
async function fixture() {
  const cwd = tmp();
  const dir = path.join(cwd, 'footage/Pasta/side');
  fs.mkdirSync(dir, { recursive: true });
  await ffmpeg(['-y', '-f', 'lavfi', '-i', 'color=c=0x404040:size=640x360:rate=30:duration=4', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', path.join(dir, 's1.mp4')]);
  await quiet(() => video({ args: ['plan', 'footage/Pasta'], flags: {}, cwd }));
  const plan = JSON.parse(fs.readFileSync(planPath(cwd), 'utf8'));
  Object.assign(plan.outputs.full, { music: false, title: 'Beef Stir Fry', segments: [seg(0, 2.5), seg(0, 2), ...TAIL], captions: [cap('Mix.', 2.5, 4)] });
  return { cwd, plan };
}

const apply = async (cwd, plan) => {
  fs.writeFileSync(planPath(cwd), JSON.stringify(plan));
  const r = await quiet(() => video({ args: ['apply', planPath(cwd)], flags: { only: 'full' }, cwd }));
  return { code: r.code, res: JSON.parse(r.out)[0] };
};

/** Applies a plan that must be refused: the problems as one string, and nothing rendered. */
async function refused(cwd, plan) {
  const { code, res } = await apply(cwd, plan);
  assert.equal(code, 1, JSON.stringify(res));
  assert.ok(!fs.existsSync(path.join(cwd, 'output')), 'nothing is rendered');
  return res.problems.join(' | ');
}

test('a full output with no title is refused, and nothing is rendered', async () => {
  const { cwd, plan } = await fixture();
  for (const title of [undefined, null, '  ']) {
    plan.outputs.full.title = title;
    assert.match(await refused(cwd, plan), /full: .*needs a title/);
  }
});

test('a title that needs more than two lines is refused', async () => {
  const { cwd, plan } = await fixture();
  plan.outputs.full.title = 'Crispy Air Fryer Honey Garlic Glazed Carrots with Toasted Sesame Seeds, Spring Onions and a Squeeze of Fresh Lime';
  assert.match(await refused(cwd, plan), /full: the title needs \d lines.*at most 2 lines/);
});

test('a first segment shorter than 2s is refused', async () => {
  const { cwd, plan } = await fixture();
  plan.outputs.full.segments[0] = seg(0, 1.9);
  assert.match(await refused(cwd, plan), /full segment 1: .*at least 2s/);
});

test('a caption that overlaps the first segment is refused by name, with the time it may start from', async () => {
  const { cwd, plan } = await fixture();
  plan.outputs.full.captions = [cap('1 cup flour.', 2.3, 3.5)];
  assert.match(await refused(cwd, plan), /full caption 1 \("1 cup flour\."\): .*first segment.*2\.5s or later/);
});

test('a caption with a word too wide to stop short of the logo is refused', async () => {
  const { cwd, plan } = await fixture();
  plan.outputs.full.captions = [cap('M'.repeat(45), 2.5, 4)];
  assert.match(await refused(cwd, plan), /full caption 1: .*too wide/);
});

const W = 1920;
/** Frame number `n` of a video as raw rgb24. */
async function frame(file, n) {
  const raw = path.join(tmp(), 'f.rgb');
  await ffmpeg(['-y', '-i', file, '-vf', `select=eq(n\\,${n})`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', raw]);
  return fs.readFileSync(raw);
}
/** How many pixels pass `is`, and the box around them. */
function find(px, is) {
  const found = { count: 0, left: Infinity, top: Infinity, right: 0, bottom: 0 };
  for (let i = 0; i < px.length; i += 3) {
    if (!is(px[i], px[i + 1], px[i + 2])) continue;
    const x = (i / 3) % W;
    const y = Math.floor(i / 3 / W);
    found.count++;
    found.left = Math.min(found.left, x); found.right = Math.max(found.right, x);
    found.top = Math.min(found.top, y); found.bottom = Math.max(found.bottom, y);
  }
  return found;
}
const pink = (px) => find(px, (r, g, b) => r > 240 && g > 208 && g < 238 && b > 235);
/** The black letters inside the box. */
function letters(px, box) {
  let top = Infinity; let bottom = 0;
  for (let y = box.top + 4; y < box.bottom - 4; y++) {
    for (let x = box.left + 4; x < box.right - 4; x++) {
      if (px[(y * W + x) * 3 + 1] < 60) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
    }
  }
  return { top, bottom };
}
/** The logo: anything much brighter than the dark footage in the top-right corner. */
function logo(px) {
  const found = find(px, () => false);
  for (let y = 0; y < 250; y++) {
    for (let x = 1500; x < W; x++) {
      if (px[(y * W + x) * 3] <= 150) continue;
      found.count++;
      found.left = Math.min(found.left, x); found.right = Math.max(found.right, x);
      found.top = Math.min(found.top, y); found.bottom = Math.max(found.bottom, y);
    }
  }
  return found;
}
const near = (actual, expected, by, what) => assert.ok(Math.abs(actual - expected) <= by, `${what}: ${actual}, expected ${expected}`);

// The first shot is 2.5s: 149 whole frames at 59.94fps, so frame 148 is its last and frame 149 the first after the cut.
let rendered;
const shortName = () => (rendered ??= (async () => {
  const { cwd, plan } = await fixture();
  return { cwd, plan, ...(await apply(cwd, plan)) };
})());

test('the title box is centred, in the measured size and colours, with capitals about 80px tall', async () => {
  const { cwd, code, res } = await shortName();
  assert.equal(code, 0, JSON.stringify(res));
  const px = await frame(fullFile(cwd), 60);
  const box = pink(px);
  near(box.left + (box.right - box.left + 1) / 2, 960, 3, 'centre x');
  near(box.top + (box.bottom - box.top + 1) / 2, 540, 3, 'centre y');
  near(box.bottom - box.top + 1, 220, 3, 'height');
  near(box.right - box.left + 1, 666, 10, 'width of BEEF STIR FRY, as in the model video');
  const text = letters(px, box);
  near(text.bottom - text.top + 1, 80, 3, 'capitals');
  near(text.top, 505, 4, 'caps top, as in the model video');
});

test('the title box appears 0.25s in and goes at the first cut', async () => {
  const { cwd } = await shortName();
  const count = async (n) => pink(await frame(fullFile(cwd), n)).count;
  assert.equal(await count(0), 0, 'first frame');
  assert.equal(await count(13), 0, '0.22s');
  assert.ok((await count(16)) > 50000, '0.27s');
  assert.ok((await count(148)) > 50000, 'last frame of the first shot');
  assert.equal(await count(149), 0, 'first frame after the cut');
});

test('the logo is top right in its measured size and place from the first frame to the last, and the video is no longer', async () => {
  const { cwd } = await shortName();
  for (const n of [0, 150, 1043]) {
    const mark = logo(await frame(fullFile(cwd), n));
    near(mark.left, 1660, 5, `left at frame ${n}`);
    near(mark.right, 1885, 5, `right at frame ${n}`);
    near(mark.top, 22, 5, `top at frame ${n}`);
  }
  near((await probe(fullFile(cwd))).duration, 17.42, 0.1, 'duration');
});

test('the video without sounds shows the same title box and logo', async () => {
  const { cwd } = await shortName();
  const [complete, silent] = [await frame(fullFile(cwd), 60), await frame(silentFile(cwd), 60)];
  assert.deepEqual(pink(silent), pink(complete));
  assert.deepEqual(logo(silent), logo(complete));
});

test('a long name takes two lines in a wider, taller box', async () => {
  const { cwd, plan } = await fixture();
  plan.outputs.full.title = 'Air Fryer Honey Garlic Glazed Carrots';
  const { code, res } = await apply(cwd, plan);
  assert.equal(code, 0, JSON.stringify(res));
  const box = pink(await frame(fullFile(cwd), 60));
  near(box.bottom - box.top + 1, 332, 3, 'height');
  near(box.top + (box.bottom - box.top + 1) / 2, 540, 3, 'centre y');
  assert.ok(box.right - box.left > 700 && box.right - box.left <= 1530, `width ${box.right - box.left}`);
});

test('the parts sheet shows the title box and names the title', async () => {
  const { cwd } = await shortName();
  const r = await quiet(() => video({ args: ['frames', planPath(cwd)], flags: { rendered: true }, cwd }));
  assert.equal(r.code, 0, r.out);
  const entry = JSON.parse(r.out)[0].clips.find((c) => /full/.test(c.clip));
  assert.deepEqual(entry.parts.map((p) => p.title ?? null).slice(0, 2), ['Beef Stir Fry', null]);
  assert.equal(entry.parts.filter((p) => p.title).length, 1);
  const { data } = await (await import('sharp')).default(path.join(cwd, entry.partsSheet)).extract({ left: 160, top: 108, width: 160, height: 54 }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const tile = [];
  for (let i = 0; i < data.length; i += 3) if (data[i] > 235 && data[i + 1] > 205 && data[i + 1] < 240 && data[i + 2] > 230) tile.push(i);
  assert.ok(tile.length > 1000, `pink pixels in the first tile: ${tile.length}`);
});

test('a changed title renders the picture again', async () => {
  const { cwd, plan } = await fixture();
  plan.outputs.full.music = null; // no complete video yet: the next apply completes the same version
  await apply(cwd, plan);
  const part = path.join(versionDir(cwd), 'assets', 'clips', 'part-001.mp4');
  const before = fs.statSync(part).mtimeMs;
  Object.assign(plan.outputs.full, { music: false, title: 'Air Fryer Honey Garlic Glazed Carrots' });
  const { code, res } = await apply(cwd, plan);
  assert.equal(code, 0, JSON.stringify(res));
  assert.notEqual(fs.statSync(part).mtimeMs, before);
  near(pink(await frame(silentFile(cwd), 60)).bottom - pink(await frame(fullFile(cwd), 60)).bottom, 0, 1, 'both files have the new box');
  near(pink(await frame(fullFile(cwd), 60)).bottom, 706, 3, 'two lines');
});

test("the reel keeps its own logo where it was, and gets no title box", async () => {
  const { cwd, plan } = await fixture();
  Object.assign(plan.outputs.reel, { music: false, segments: [seg(0, 2.5)] });
  fs.writeFileSync(planPath(cwd), JSON.stringify(plan));
  const r = await quiet(() => video({ args: ['apply', planPath(cwd)], flags: { only: 'reel' }, cwd }));
  assert.equal(r.code, 0, r.out);
  const raw = path.join(tmp(), 'reel.rgb');
  await ffmpeg(['-y', '-ss', '1', '-i', path.join(cwd, 'output/pasta/videos/reel/v-1/pasta-reel.mp4'), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', raw]);
  const px = fs.readFileSync(raw);
  const mark = { left: Infinity, top: Infinity, right: 0 };
  let title = 0;
  for (let i = 0; i < px.length; i += 3) {
    const x = (i / 3) % 1080;
    const y = Math.floor(i / 3 / 1080);
    if (px[i] > 240 && px[i + 1] > 208 && px[i + 1] < 238 && px[i + 2] > 235) title++;
    if (px[i] <= 150) continue;
    mark.left = Math.min(mark.left, x); mark.right = Math.max(mark.right, x); mark.top = Math.min(mark.top, y);
  }
  assert.equal(title, 0);
  near(mark.left, 784, 5, 'left');
  near(mark.right, 1013, 5, 'right');
  near(mark.top, 61, 5, 'top');
});
