// Steadying, scene by scene, before the parts are joined. Each segment's raw clip is checked first: a tripod shot is
// left as filmed, a shot whose camera moves (or that says `steady: true`) is steadied, and the steadied part is measured
// again. Still shaky: it is steadied harder, on the steadiest stretch of the same length close to the planned one.
// Still shaky after that: apply warns.
//
// The camera's path comes from the stabiliser's own motion file (vidstabdetect, written as text): for each frame the
// median move of its matched blocks. "Shake" is how far that path strays from itself averaged over half a second each
// way, in pixels of the finished video. A slow, smooth move scores near 0; a hand-held wobble scores high.
import fs from 'node:fs';
import path from 'node:path';
import { runFfmpeg } from './ffmpeg.mjs';
import { cameraMoves, greyFrames } from './shake.mjs';
import { OUTPUTS, screenScale } from './plan.mjs';

export const STEADY = {
  // Shake left after steadying (pixels of the finished video) that counts as steady: a calm hand-held stretch of the
  // team's footage measures about 16, a tripod shot 0 to 12.
  maxShake: 20,
  // How much a steadied shot may be zoomed in to hide the moved edges, in % (agreed with the team: up to 15).
  zoom: { min: 5, max: 15 },
  // First try: the path averaged over half a second each way. Second try: a full second, the most zoom, and the
  // steadiest stretch within `search` seconds of the planned start.
  tries: [{ seconds: 0.5, maxangle: 0.03 }, { seconds: 1, maxangle: 0.05, zoom: 15 }],
  search: 1.5,
  step: 0.1,
};

/** A path for an ffmpeg filter option: forward slashes, colons escaped. */
const filterPath = (p) => p.replace(/\\/g, '/').replace(/:/g, '\\:');
const median = (a) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[s.length >> 1];
};

/** The vidstabdetect option that writes its motion file as text, so it can be read here and by vidstabtransform. */
export const detectFilter = (trf) => `vidstabdetect=shakiness=5:accuracy=15:fileformat=ascii:result='${filterPath(trf)}'`;

/** Each frame's camera move [dx, dy] (pixels of the analysed picture) from a text motion file. */
export function readMotion(text) {
  return [...text.matchAll(/^Frame \d+ \(List \d+ \[(.*)\]\)\s*$/gm)].map((m) => {
    const lm = [...m[1].matchAll(/LM (-?\d+) (-?\d+)/g)];
    return [median(lm.map((x) => Number(x[1]))), median(lm.map((x) => Number(x[2])))];
  });
}

/** The path averaged `r` frames each way; near the ends the window shrinks evenly, so a steady glide is kept whole. */
function smooth(a, r) {
  return a.map((_, i) => {
    const k = Math.min(r, i, a.length - 1 - i);
    let t = 0;
    for (let j = i - k; j <= i + k; j++) t += a[j];
    return t / (2 * k + 1);
  });
}

/**
 * How much the camera shakes over frames [from, to) of `steps`: { shake, peakX, peakY }. `shake`: the root mean
 * square of the path's stray from its average over `seconds` each way, times `scale` (to pixels of the finished
 * video). peakX, peakY: the largest stray on each axis in the analysed picture's pixels (what a stabiliser must hide).
 */
export function shakeOf(steps, fps, { from = 0, to = steps.length, scale = 1, seconds = 0.5 } = {}) {
  const part = steps.slice(from, to);
  if (part.length < 3) return { shake: 0, peakX: 0, peakY: 0 };
  const xs = [0];
  const ys = [0];
  for (const [dx, dy] of part.slice(1)) { xs.push(xs.at(-1) + dx); ys.push(ys.at(-1) + dy); }
  const r = Math.max(1, Math.round(fps * seconds));
  const sx = smooth(xs, r);
  const sy = smooth(ys, r);
  let e = 0;
  let peakX = 0;
  let peakY = 0;
  xs.forEach((x, i) => {
    const ex = x - sx[i];
    const ey = ys[i] - sy[i];
    e += ex * ex + ey * ey;
    peakX = Math.max(peakX, Math.abs(ex));
    peakY = Math.max(peakY, Math.abs(ey));
  });
  return { shake: Math.round(Math.sqrt(e / xs.length) * scale * 10) / 10, peakX, peakY };
}

/** Runs the stabiliser's first pass on `crop` of a file from `at` for `seconds`; returns each frame's move. */
export async function detectMotion(srcFile, crop, at, seconds, trf, extra = '') {
  const vf = `crop=${crop.width}:${crop.height}:${crop.left}:${crop.top},${detectFilter(trf)}${extra}`;
  const r = await runFfmpeg(['-y', '-ss', String(at), '-t', String(seconds), '-i', srcFile, '-an', '-vf', vf, '-f', 'null', '-']);
  if (r.code !== 0 || !fs.existsSync(trf)) return { steps: [], stderr: r.stderr };
  return { steps: readMotion(fs.readFileSync(trf, 'utf8')), stderr: r.stderr };
}

/**
 * The stabiliser settings for try `n` (0 or 1) of a part: it averages the path over the try's seconds each way and
 * zooms in just enough to hide how far the path strays from that average, plus what a turn of the frame needs, between
 * STEADY.zoom.min and max. The zoom is shared: a turn of `maxangle` uses about ratio x sin(maxangle) of it (ratio: the
 * long side over the short), at most a third, and the shift gets the rest, so a frame shifted and turned to the limit
 * never shows an edge.
 */
export function steadySettings(n, steps, fps, crop) {
  const t = STEADY.tries[n];
  const smoothing = Math.max(1, Math.round(fps * t.seconds));
  const { peakX, peakY } = shakeOf(steps, fps, { seconds: t.seconds });
  const ratio = Math.max(crop.width, crop.height) / Math.min(crop.width, crop.height);
  const turn = (a) => ratio * Math.sin(a); // the share of the frame a turn of `a` radians takes from each side, twice over
  const need = Math.ceil(Math.max((200 * peakX) / crop.width, (200 * peakY) / crop.height) + 100 * turn(t.maxangle)) + 1;
  const zoom = t.zoom ?? Math.min(STEADY.zoom.max, Math.max(STEADY.zoom.min, need));
  const maxangle = Math.round(Math.min(t.maxangle, Math.asin(Math.min(1, zoom / 300 / ratio))) * 10000) / 10000;
  const maxshift = Math.max(0, Math.floor((crop.width * (zoom / 100 - turn(maxangle))) / 2));
  return { smoothing, zoom, maxshift, maxangle };
}

/** The vidstabtransform filter for these settings. */
export const transformFilter = (trf, s) =>
  `vidstabtransform=input='${filterPath(trf)}':smoothing=${s.smoothing}:maxshift=${s.maxshift}:maxangle=${s.maxangle}:optzoom=0:zoom=${s.zoom}:interpol=bicubic`;

/**
 * Whether a segment needs steadying, from its raw clip: `steady: true` always, `steady: false` never (a move the
 * editor wants kept), otherwise when the shake check sees the camera move in it.
 */
export async function needsSteadying(seg, clip, srcFile, tmpDir, frame = OUTPUTS.reel) {
  if (seg.steady === true) return { steady: true, why: 'steady' };
  if (seg.steady === false) return { steady: false, why: 'kept' };
  const g = await greyFrames(srcFile, seg, clip, path.join(tmpDir, 'needs-steady.raw'), { frame });
  const m = cameraMoves(g.frames, g.w, g.h);
  return { steady: m.moves, why: m.moves ? 'moves' : 'still', share: m.share };
}

/** Scene changes (seconds into the clip) between `at` and `at + seconds`, found as `clipSheet` finds them. */
export async function sceneCuts(srcFile, crop, at, seconds) {
  const vf = `crop=${crop.width}:${crop.height}:${crop.left}:${crop.top},scale=320:-2,select='gt(scene,0.3)',showinfo`;
  const r = await runFfmpeg(['-ss', String(at), '-t', String(seconds), '-i', srcFile, '-an', '-vf', vf, '-f', 'null', '-']);
  return [...r.stderr.matchAll(/pts_time:(\d+(?:\.\d+)?)/g)].map((m) => at + Number(m[1]));
}

/**
 * The start of the steadiest stretch of `length` seconds within STEADY.search seconds of `seg.start` in the same clip,
 * from one motion pass over that range. A stretch that crosses a scene change the planned one does not (another take,
 * a jump) is never picked, so the shot stays the same footage. Returns { start, shake } (shake in pixels of the
 * finished video), or null.
 */
export async function steadiestStart(seg, clip, crop, srcFile, trf, frame = OUTPUTS.reel) {
  const length = seg.end - seg.start;
  const lo = Math.max(0, seg.start - STEADY.search);
  const hi = Math.min(clip.duration - length, seg.start + STEADY.search);
  if (hi <= lo) return null;
  const { steps } = await detectMotion(srcFile, crop, lo, hi + length - lo, trf);
  if (!steps.length) return null;
  const cuts = (await sceneCuts(srcFile, crop, lo, hi + length - lo)).filter((c) => !(c > seg.start && c < seg.end));
  const crosses = (t) => cuts.some((c) => c > t + 0.05 && c < t + length - 0.05);
  const fps = steps.length / (hi + length - lo);
  const n = Math.round(length * fps);
  const scale = screenScale(crop, clip, frame);
  let best = null;
  for (let t = lo; t <= hi + 1e-6; t += STEADY.step) {
    const from = Math.round((t - lo) * fps);
    if (from + n > steps.length) break;
    if (crosses(t)) continue;
    const { shake } = shakeOf(steps, fps, { from, to: from + n, scale });
    // Closer to the planned start wins a tie, so the cut moves only when it helps.
    const score = shake + 0.5 * Math.abs(t - seg.start);
    if (!best || score < best.score) best = { start: Math.round(t * 100) / 100, shake, score };
  }
  return best && { start: best.start, shake: best.shake };
}
