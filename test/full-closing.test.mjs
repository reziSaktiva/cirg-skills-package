import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runFfmpeg, probe } from '../src/video/ffmpeg.mjs';
import video from '../src/commands/video.mjs';
import { CLOSING_DIR } from '../src/video/closing.mjs';

// The full video's closing scene (ADR 0037, ticket 180), tested through `cirg video` on small generated clips. The clips are
// a flat dark grey, so every white pixel left of the logo is the card, the social names or the website, and any darker
// pixel is the picture under the website (or an outline).

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-fz-'));
const planPath = (cwd) => path.join(cwd, 'projects', 'pasta', 'videos', 'cut-plan.json');
const versionDir = (cwd) => path.join(cwd, 'output', 'pasta', 'videos', 'full', 'v-1');
const fullFile = (cwd) => path.join(versionDir(cwd), 'pasta-full.mp4');
const silentFile = (cwd) => path.join(versionDir(cwd), 'pasta-full-wo-sounds.mp4');
const seg = (start, end) => ({ angle: 'side', file: 's1.mp4', subject: 'food', start, end });
const cap = (text, start, end) => ({ text, start, end });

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

/**
 * A full video of 895 frames at 59.94fps (14.93s): the closing scene starts 2.93s in. Its only caption is over before that.
 */
async function fixture() {
  const cwd = tmp();
  const dir = path.join(cwd, 'footage/Pasta/side');
  fs.mkdirSync(dir, { recursive: true });
  await ffmpeg(['-y', '-f', 'lavfi', '-i', 'color=c=0x404040:size=640x360:rate=30:duration=4', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', path.join(dir, 's1.mp4')]);
  await quiet(() => video({ args: ['plan', 'footage/Pasta'], flags: {}, cwd }));
  const plan = JSON.parse(fs.readFileSync(planPath(cwd), 'utf8'));
  Object.assign(plan.outputs.full, { music: false, title: 'Beef Stir Fry', segments: [seg(0, 2), seg(0, 4), seg(0, 4), seg(0, 4), seg(0, 1)], captions: [cap('Mix.', 2, 2.9)] });
  return { cwd, plan };
}

const apply = async (cwd, plan, flags = {}) => {
  fs.writeFileSync(planPath(cwd), JSON.stringify(plan));
  const r = await quiet(() => video({ args: ['apply', planPath(cwd)], flags: { only: 'full', ...flags }, cwd }));
  return { code: r.code, res: JSON.parse(r.out)[0] };
};

test('a caption that overlaps the last 12s is refused by name, with the time it must end by', async () => {
  const { cwd, plan } = await fixture();
  plan.outputs.full.captions = [cap('1 cup flour.', 2, 2.94)];
  const { code, res } = await apply(cwd, plan);
  assert.equal(code, 1, JSON.stringify(res));
  assert.match(res.problems.join(' | '), /full caption 1 \("1 cup flour\."\): .*last 12s.*end at 2\.93s or earlier/);
  assert.ok(!fs.existsSync(path.join(cwd, 'output')), 'nothing is rendered');
  plan.outputs.full.captions = [cap('1 cup flour.', 2, 2.93)];
  const accepted = await apply(cwd, { ...plan, outputs: { ...plan.outputs, full: { ...plan.outputs.full, music: 'none.mp3' } } });
  assert.doesNotMatch(accepted.res.problems.join(' | '), /caption/);
});

const W = 1920;
/** Frame number `n` of a video as raw rgb24. */
async function frame(file, n) {
  const raw = path.join(tmp(), 'f.rgb');
  await ffmpeg(['-y', '-i', file, '-vf', `select=eq(n\\,${n})`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', raw]);
  return fs.readFileSync(raw);
}
/** The white pixels outside the logo's corner (how many, and the box around them). */
function white(px) {
  const found = { count: 0, left: Infinity, top: Infinity, right: 0, bottom: 0 };
  for (let i = 0; i < px.length; i += 3) {
    const x = (i / 3) % W;
    const y = Math.floor(i / 3 / W);
    if (px[i] <= 225 || px[i + 1] <= 225 || px[i + 2] <= 225 || (x > 1500 && y < 250)) continue;
    found.count++;
    found.left = Math.min(found.left, x); found.right = Math.max(found.right, x);
    found.top = Math.min(found.top, y); found.bottom = Math.max(found.bottom, y);
  }
  return found;
}
const brightness = (px, x, y) => px[(y * W + x) * 3];
/** How many clearly bright pixels the logo's corner has. */
function logo(px) {
  let n = 0;
  for (let y = 0; y < 250; y++) for (let x = 1500; x < W; x++) if (brightness(px, x, y) > 200) n++;
  return n;
}
const near = (actual, expected, by, what) => assert.ok(Math.abs(actual - expected) <= by, `${what}: ${actual}, expected ${expected}`);
const whiteAt = async (file, n) => white(await frame(file, n));

// 895 frames at 59.94fps: the card from frame 176 to 355, the names from 416 to 595, the website from 715 to the last, 894.
let rendered;
const shared = () => (rendered ??= (async () => {
  const { cwd, plan } = await fixture();
  return { cwd, plan, ...(await apply(cwd, plan)) };
})());

test('the video is as long as its segments', async () => {
  const { cwd, code, res } = await shared();
  assert.equal(code, 0, JSON.stringify(res));
  near((await probe(fullFile(cwd))).duration, 895 / (60000 / 1001), 0.02, 'duration');
});

test('the card is on the left from 12 to 9s before the end, popping in and out', async () => {
  const { cwd } = await shared();
  const card = await whiteAt(fullFile(cwd), 266);
  near(card.left, 78, 4, 'left');
  near(card.right, 365, 4, 'right');
  near(card.top, 390, 4, 'top');
  near(card.bottom, 683, 4, 'bottom');
  const [growing, shrinking] = [await whiteAt(fullFile(cwd), 178), await whiteAt(fullFile(cwd), 354)];
  for (const [what, small] of [['popping in', growing], ['popping out', shrinking]]) {
    assert.ok(small.count > 0 && small.right - small.left < 200, `${what}: ${JSON.stringify(small)}`);
    near((small.left + small.right) / 2, 222, 4, `${what}, centred`);
  }
  assert.equal((await whiteAt(fullFile(cwd), 172)).count, 0, 'before');
  assert.equal((await whiteAt(fullFile(cwd), 358)).count, 0, 'after');
});

test('the social names are lower left from 8 to 5s before the end, sliding in from the left and fading out', async () => {
  const { cwd } = await shared();
  const names = await whiteAt(fullFile(cwd), 506);
  assert.ok(names.left > 12 && names.left < 40, `left ${names.left}`);
  near(names.right, 920, 15, 'right');
  near(names.top, 680, 6, 'top');
  near(names.bottom, 865, 8, 'bottom');
  const sliding = await whiteAt(fullFile(cwd), 421);
  assert.ok(sliding.count > 0 && sliding.right < 800, `sliding in: ${JSON.stringify(sliding)}`);
  const fading = await whiteAt(fullFile(cwd), 592);
  assert.ok(fading.count < names.count / 4, `fading: ${fading.count} of ${names.count}`);
  assert.equal((await whiteAt(fullFile(cwd), 412)).count, 0, 'before');
  assert.equal((await whiteAt(fullFile(cwd), 598)).count, 0, 'after');
});

test('the website fades into the centre for the last 3s and stays to the end', async () => {
  const { cwd } = await shared();
  assert.equal((await whiteAt(fullFile(cwd), 712)).count, 0, 'before');
  assert.equal((await whiteAt(fullFile(cwd), 718)).count, 0, 'still faint');
  for (const n of [770, 894]) {
    const web = await whiteAt(fullFile(cwd), n);
    near((web.left + web.right) / 2, 960, 8, `centre at frame ${n}`);
    near(web.right - web.left, 935, 20, `width at frame ${n}`);
    near(web.top, 467, 10, `top at frame ${n}`);
    near(web.bottom, 600, 10, `bottom at frame ${n}`);
  }
});

test('the picture under the website darkens to about half, and the logo does not', async () => {
  const { cwd } = await shared();
  const [plain, last] = [await frame(fullFile(cwd), 700), await frame(fullFile(cwd), 894)];
  for (const [x, y] of [[100, 100], [200, 900], [1700, 600]]) near(brightness(last, x, y) / brightness(plain, x, y), 0.5, 0.06, `at ${x},${y}`);
  near(logo(last), logo(plain), logo(plain) * 0.03, 'logo');
});

test('the video without sounds shows the same closing scene', async () => {
  const { cwd } = await shared();
  for (const n of [266, 506, 894]) assert.deepEqual(await frame(silentFile(cwd), n), await frame(fullFile(cwd), n), `frame ${n}`);
});

test('the parts sheet has a picture of the card, the social names and the website', async () => {
  const { cwd } = await shared();
  const r = await quiet(() => video({ args: ['frames', planPath(cwd)], flags: { rendered: true }, cwd }));
  assert.equal(r.code, 0, r.out);
  const entry = JSON.parse(r.out)[0].clips.find((c) => /full/.test(c.clip));
  const shown = Object.fromEntries(entry.parts.filter((p) => p.closing).map((p) => [p.closing, p]));
  assert.deepEqual(Object.keys(shown), ['card', 'social', 'website']);
  // Each tile is taken while its part is whole: 480px wide, a quarter of the frame, 4 per row.
  const sheet = (await import('sharp')).default(path.join(cwd, entry.partsSheet));
  const { data, info } = await sheet.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const [name, x, y] of [['card', 90, 130], ['social', 100, 195], ['website', 240, 135]]) {
    const { tile } = shown[name];
    const [left, top] = [(tile % entry.partsPerRow) * 480, Math.floor(tile / entry.partsPerRow) * 270];
    let count = 0;
    for (let dy = -20; dy < 20; dy++) for (let dx = -60; dx < 60; dx++) if (data[((top + y + dy) * info.width + left + x + dx) * 3 + 2] > 200) count++;
    assert.ok(count > 40, `${name}: ${count} white pixels on tile ${tile}`);
  }
});

test('changing only the music keeps the picture; a changed closing picture file renders it again', async () => {
  const pictures = tmp();
  fs.cpSync(CLOSING_DIR, pictures, { recursive: true });
  process.env.CIRG_CLOSING_DIR = pictures;
  try {
    const { cwd, plan } = await fixture();
    plan.outputs.full.music = null; // no complete video yet: the next apply completes the same version
    await apply(cwd, plan);
    const part = path.join(versionDir(cwd), 'assets', 'clips', 'part-001.mp4');
    const before = fs.statSync(part).mtimeMs;
    plan.outputs.full.music = false;
    await apply(cwd, plan);
    assert.equal(fs.statSync(part).mtimeMs, before, 'only the sound was added');
    const sharp = (await import('sharp')).default;
    await sharp({ create: { width: 288, height: 294, channels: 4, background: '#FF0000' } }).png().toFile(path.join(pictures, 'card.png'));
    const { code, res } = await apply(cwd, plan, { 'in-place': true });
    assert.equal(code, 0, JSON.stringify(res));
    assert.notEqual(fs.statSync(part).mtimeMs, before);
    const again = await frame(silentFile(cwd), 266);
    assert.ok(again[(530 * W + 222) * 3] > 200 && again[(530 * W + 222) * 3 + 1] < 40, 'the new card');
  } finally {
    delete process.env.CIRG_CLOSING_DIR;
  }
});
