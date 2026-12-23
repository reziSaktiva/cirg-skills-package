import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runFfmpeg, probe } from '../src/video/ffmpeg.mjs';
import video from '../src/commands/video.mjs';
import { recipeLines } from '../src/video/wrap.mjs';

// Captions on the full video (ADR 0031, ticket 133), tested through `cirg video` on small generated clips. The clips are a
// flat dark grey, so every white pixel left of the logo in the finished video is caption text. Every fixture opens with a 2s
// shot under the title box (test/full-opening.test.mjs), so the captions start at 2s or later, and ends with `TAIL`, the room
// for the closing scene (test/full-closing.test.mjs), so they are over by then.

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-fc-'));
const planPath = (cwd) => path.join(cwd, 'projects', 'pasta', 'videos', 'cut-plan.json');
const versionDir = (cwd) => path.join(cwd, 'output', 'pasta', 'videos', 'full', 'v-1');
const fullFile = (cwd) => path.join(versionDir(cwd), 'pasta-full.mp4');
const seg = (start, end) => ({ angle: 'side', file: 's1.mp4', subject: 'food', start, end });
/** 13s more: no caption may be on screen in the last 12s. */
const TAIL = [seg(0, 4), seg(0, 4), seg(0, 4), seg(0, 1)];
const cap = (text, start, end, extra = {}) => ({ text, start, end, ...extra });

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

async function fixture() {
  const cwd = tmp();
  const dir = path.join(cwd, 'footage/Pasta/side');
  fs.mkdirSync(dir, { recursive: true });
  await ffmpeg(['-y', '-f', 'lavfi', '-i', 'color=c=0x404040:size=640x360:rate=30:duration=4', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', path.join(dir, 's1.mp4')]);
  await quiet(() => video({ args: ['plan', 'footage/Pasta'], flags: {}, cwd }));
  const plan = JSON.parse(fs.readFileSync(planPath(cwd), 'utf8'));
  plan.outputs.full.music = false;
  plan.outputs.full.title = 'Pasta';
  plan.outputs.full.segments = [seg(0, 2), seg(0, 4), ...TAIL];
  return { cwd, plan };
}

const apply = async (cwd, plan) => {
  fs.writeFileSync(planPath(cwd), JSON.stringify(plan));
  const r = await quiet(() => video({ args: ['apply', planPath(cwd)], flags: { only: 'full' }, cwd }));
  return { code: r.code, res: JSON.parse(r.out)[0] };
};

/** The white pixels of the frame at `at` seconds: how many, the box around them, and the brightest pixel top-left. The logo (from x 1660) is not counted. */
async function white(file, at) {
  const raw = path.join(tmp(), 'f.gray');
  await ffmpeg(['-y', '-ss', String(at), '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'gray', raw]);
  const px = fs.readFileSync(raw);
  const found = { count: 0, left: Infinity, top: Infinity, right: 0, bottom: 0, peak: 0, rows: new Set() };
  for (let y = 0; y < 1080; y++) {
    for (let x = 0; x < 1640; x++) {
      const v = px[y * 1920 + x];
      if (y < 400 && v > found.peak) found.peak = v;
      if (v <= 225) continue;
      found.count++;
      found.rows.add(y);
      found.left = Math.min(found.left, x); found.right = Math.max(found.right, x);
      found.top = Math.min(found.top, y); found.bottom = Math.max(found.bottom, y);
    }
  }
  return found;
}

test('a full output with no captions is refused, and nothing is rendered', async () => {
  const { cwd, plan } = await fixture();
  for (const captions of [[], undefined]) {
    plan.outputs.full.captions = captions;
    const { code, res } = await apply(cwd, plan);
    assert.equal(code, 1);
    assert.match(res.problems.join(' '), /full: .*needs captions/);
    assert.ok(!fs.existsSync(path.join(cwd, 'output')), 'nothing is rendered');
  }
});

// One render shared by the checks of two captions inside one segment.
let rendered;
const twoCaptions = () => (rendered ??= (async () => {
  const { cwd, plan } = await fixture();
  plan.outputs.full.captions = [cap('1 cup flour.', 2.5, 3.9), cap('2 large eggs, lightly beaten.', 4.1, 5.5)];
  return { cwd, ...(await apply(cwd, plan)) };
})());

test('captions are drawn top-left, each in turn, and counted in the result', async () => {
  const { cwd, code, res } = await twoCaptions();
  assert.equal(code, 0, JSON.stringify(res));
  assert.equal(res.written[0].captions, 2);
  const info = await probe(fullFile(cwd));
  assert.deepEqual([info.width, info.height], [1920, 1080]);
  assert.equal((await white(fullFile(cwd), 2.25)).count, 0, 'nothing before the first caption starts');
  const first = await white(fullFile(cwd), 3.2);
  assert.ok(first.count > 2000, `white pixels ${first.count}`);
  assert.ok(first.left >= 106 && first.left <= 122, `left ${first.left}`);
  assert.ok(first.top >= 81 && first.top <= 87, `caps top ${first.top}`);
  assert.ok(first.bottom - first.top >= 44 && first.bottom - first.top <= 62, `one line of 47px caps (a comma hangs a little lower), ${first.bottom - first.top}`);
  assert.ok(first.right < 700 && first.bottom < 200, 'nothing in the middle of the frame');
  const second = await white(fullFile(cwd), 4.8);
  assert.ok(second.right > first.right + 300, `the second, longer caption replaced the first (${first.right} then ${second.right})`);
  assert.equal((await white(fullFile(cwd), 5.75)).count, 0, 'gone after it ends');
});

test('a caption fades in over 0.4s from its start and out over 0.2s to its end', async () => {
  const { cwd } = await twoCaptions();
  const peak = async (at) => (await white(fullFile(cwd), at)).peak;
  const background = await peak(2.2);
  const full = await peak(3.2);
  assert.ok(full > 240, `full ${full}`);
  const share = async (at) => ((await peak(at)) - background) / (full - background);
  const early = await share(2.6); // 0.1s of 0.4s in
  assert.ok(early > 0.1 && early < 0.5, `0.1s in: ${early}`);
  assert.ok((await share(2.95)) > 0.9, 'fully in after 0.4s');
  assert.ok((await share(3.65)) > 0.9, 'still full 0.25s before the end');
  const leaving = await share(3.8); // 0.1s before the end
  assert.ok(leaving > 0.25 && leaving < 0.75, `0.1s before the end: ${leaving}`);
});

const THREE_LINES = 'Continue roasting for another 10-12 minutes, or until the carrots are tender and caramelised at the edges.';

test('a long caption wraps onto three lines 94px apart; one that needs a fourth is refused', async () => {
  const { cwd, plan } = await fixture();
  plan.outputs.full.captions = [cap(`${THREE_LINES} Serve warm.`, 2.5, 5)];
  const refused = await apply(cwd, plan);
  assert.equal(refused.code, 1);
  assert.match(refused.res.problems.join(' '), /full caption 1: the text needs 4 lines.*at most 3 lines/);
  assert.ok(!fs.existsSync(path.join(cwd, 'output')), 'nothing is rendered');
  plan.outputs.full.captions = [cap(THREE_LINES, 2.5, 5)];
  const { code, res } = await apply(cwd, plan);
  assert.equal(code, 0, JSON.stringify(res));
  const w = await white(fullFile(cwd), 3.5);
  const bands = [...w.rows].sort((a, b) => a - b).reduce((out, y) => { if (!out.length || y - out.at(-1)[1] > 8) out.push([y, y]); else out.at(-1)[1] = y; return out; }, []);
  assert.equal(bands.length, 3, JSON.stringify(bands));
  assert.ok(Math.abs(bands[1][0] - bands[0][0] - 94) <= 3 && Math.abs(bands[2][0] - bands[1][0] - 94) <= 3, JSON.stringify(bands));
  assert.ok(w.right <= 110 + 1500 + 10, `right ${w.right}`);
});

test('captions outside the video and reel caption fields are refused, and nothing is rendered', async () => {
  const { cwd, plan } = await fixture();
  plan.outputs.full.captions = [cap('Mix.', -0.5, 1), cap('Bake.', 5, 30), cap('Serve.', 3, 4, { style: 'label', prefix: 'Add' }), cap(' ', 3, 4)];
  const { code, res } = await apply(cwd, plan);
  assert.equal(code, 1);
  const problems = res.problems.join(' | ');
  assert.match(problems, /full caption 1: start and end/);
  assert.match(problems, /full caption 2: ends at 30s, after the video ends/);
  assert.match(problems, /full caption 3: .*only text, start and end.*"style", "prefix"/);
  assert.match(problems, /full caption 4: text is empty/);
  assert.ok(!fs.existsSync(path.join(cwd, 'output')), 'nothing is rendered');
});

test('frames --rendered shows every full caption on the parts sheet, also several inside one segment', async () => {
  const { cwd } = await twoCaptions();
  const r = await quiet(() => video({ args: ['frames', planPath(cwd)], flags: { rendered: true }, cwd }));
  assert.equal(r.code, 0, r.out);
  const entry = JSON.parse(r.out)[0].clips.find((c) => /full/.test(c.clip));
  assert.deepEqual(entry.parts.flatMap((p) => p.captions ?? []), ['1 cup flour.', '2 large eggs, lightly beaten.']);
  // Two captions inside the second segment: besides each segment's middle picture (the second falls between the two), one for each.
  assert.deepEqual(entry.parts.slice(0, 4).map((p) => p.captions?.length ?? 0), [0, 1, 0, 1]);
  assert.ok(entry.parts.slice(4).every((p) => !p.captions), 'nothing after them');
  assert.equal(entry.partsPerRow, 4);
  const sheet = path.join(cwd, entry.partsSheet);
  const meta = await (await import('sharp')).default(sheet).metadata();
  assert.equal(meta.width, 4 * 480, 'tiles wide enough to read the captions');
  for (const tile of [1, 3]) {
    const { data } = await (await import('sharp')).default(sheet).extract({ left: tile * 480, top: 0, width: 300, height: 60 }).greyscale().raw().toBuffer({ resolveWithObject: true });
    assert.ok(data.some((v) => v > 200), `tile ${tile} shows its caption`);
  }
});

test('full captions have the bundled font, so a computer without the team fonts is told of none missing', async () => {
  const { cwd, plan } = await fixture();
  plan.outputs.full.captions = [cap('Mix.', 2.5, 4)];
  const before = process.env.CIRG_FONTS_DIR;
  process.env.CIRG_FONTS_DIR = tmp(); // no team fonts
  try {
    const { code, res } = await apply(cwd, plan);
    assert.equal(code, 0, JSON.stringify(res));
    assert.equal(res.fontsMissing, undefined);
  } finally {
    if (before === undefined) delete process.env.CIRG_FONTS_DIR; else process.env.CIRG_FONTS_DIR = before;
  }
});

test('a caption wraps into even lines, keeping a number with its unit and no line ending on "a" or "on"', () => {
  const cases = [
    'Add the remaining 30 g melted butter (about 2 tablespoons).',
    'Toss until evenly coated, then arrange the carrots in a single layer on a baking sheet.',
    'Continue roasting for another 10-12 minutes, or until the carrots are tender and the edges are caramelized.',
  ];
  for (const text of cases) {
    const lines = recipeLines(text);
    assert.ok(lines.length <= 3, lines.join(' / '));
    assert.equal(lines.join(' '), text.toUpperCase(), 'no word changes');
    for (const line of lines.slice(0, -1)) {
      assert.doesNotMatch(line, /(^| )(\(?ABOUT|A|AN|THE|ON|OF|TO|IN|AND|OR)$/, lines.join(' / '));
      assert.doesNotMatch(line, /\d$/, lines.join(' / '));
    }
    const longest = Math.max(...lines.map((l) => l.length));
    assert.ok(Math.min(...lines.map((l) => l.length)) > longest / 2, `uneven: ${lines.join(' / ')}`);
  }
});
