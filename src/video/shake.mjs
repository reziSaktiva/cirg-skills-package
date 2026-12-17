import fs from 'node:fs';
import path from 'node:path';
import { runFfmpeg } from './ffmpeg.mjs';
import { resolveCrop } from './render.mjs';
import { OUTPUTS, screenScale } from './plan.mjs';

// The shake check. Shots are compared as small grey pictures of what the viewer sees (each segment's 9:16 crop),
// SHAKE.width pixels wide, so one pixel here is about (the output's width) / SHAKE.width pixels of the finished video.
export const SHAKE = {
  width: 160,
  fps: 10,
  // A camera that moves inside a shot: the picture moves at least `step` pixels (about 13px of the finished video)
  // between two looks `gap` tenths of a second apart, on at least `share` of the looks. A tripod shot with food and
  // hands moving in it stays near 0.
  step: 2,
  gap: 3,
  share: 0.15,
  // Each look is cut into cols x rows blocks. The whole picture's move is searched up to `radius` pixels; a block
  // with detail (grey spread `detail`) that lines up (differs by at most `match`) only once moved counts for the
  // camera, one that lines up unmoved counts against it. The camera moved when at least `min` blocks moved and more
  // than twice as many as stayed still.
  blocks: { cols: 4, rows: 6, radius: 16, detail: 6, match: 10, min: 3 },
  // A jolt between two shots: the second is the first moved by `minShift` pixels or more (about 13px of the finished
  // video) and lines up with it again (`match`: the moved pictures differ by at most this much, 0 to 255, and by at
  // most `gain` of what they differ by unmoved). Identical framing (no move) is a jump cut, and a different shot does
  // not line up at all: neither is a jolt.
  minShift: 2,
  search: 48,
  match: 14,
  gain: 0.7,
};

/** Grey pictures of a segment's crop, from `at` (seconds into the clip) for `seconds`, `fps` a second. */
export async function greyFrames(srcFile, seg, clip, tmpFile, { at = seg.start, seconds = seg.end - seg.start, fps = SHAKE.fps, frames = null, frame = OUTPUTS.reel } = {}) {
  const c = resolveCrop(seg.crop, clip.width, clip.height, frame);
  const w = SHAKE.width;
  const h = Math.max(2, Math.round((w * c.height) / c.width / 2) * 2);
  const vf = `crop=${c.width}:${c.height}:${c.left}:${c.top},fps=${fps},scale=${w}:${h}:flags=area,format=gray`;
  const args = ['-y', '-ss', String(at), '-t', String(seconds), '-i', srcFile, '-an', '-vf', vf, ...(frames ? ['-frames:v', String(frames)] : []), '-f', 'rawvideo', tmpFile];
  const r = await runFfmpeg(args);
  if (r.code !== 0 || !fs.existsSync(tmpFile)) return { w, h, frames: [] };
  const buf = fs.readFileSync(tmpFile);
  fs.rmSync(tmpFile, { force: true });
  const n = Math.floor(buf.length / (w * h));
  return { w, h, frames: Array.from({ length: n }, (_, i) => buf.subarray(i * w * h, (i + 1) * w * h)) };
}

/** Mean absolute difference of `b` moved by (dx, dy) against `a`, over the part both cover (every `stride` pixel). */
function diffAt(a, b, w, h, dx, dy, stride = 1) {
  let sum = 0;
  let n = 0;
  for (let y = Math.max(0, dy); y < Math.min(h, h + dy); y += stride) {
    const ra = y * w;
    const rb = (y - dy) * w;
    for (let x = Math.max(0, dx); x < Math.min(w, w + dx); x += stride) {
      sum += Math.abs(a[ra + x] - b[rb + x - dx]);
      n++;
    }
  }
  return n ? sum / n : 255;
}

/** Halves a grey picture. */
function half(p, w, h) {
  const w2 = w >> 1;
  const h2 = h >> 1;
  const out = new Uint8Array(w2 * h2);
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
    const i = 2 * y * w + 2 * x;
    out[y * w2 + x] = (p[i] + p[i + 1] + p[i + w] + p[i + w + 1]) >> 2;
  }
  return out;
}

/**
 * How far picture `b` has moved from `a`: { dx, dy, err, err0 } (err: their difference once moved back, err0: unmoved).
 * Searches up to `radius` pixels, coarse on half-size pictures first when the radius is large.
 */
export function shiftBetween(a, b, w, h, radius = 3) {
  const best = { dx: 0, dy: 0, err: Infinity };
  const look = (cx, cy, r, pa, pb, pw, ph, scale, stride) => {
    let m = { dx: cx, dy: cy, err: Infinity };
    for (let dy = cy - r; dy <= cy + r; dy++) for (let dx = cx - r; dx <= cx + r; dx++) {
      if (Math.abs(dx) > pw / 3 || Math.abs(dy) > ph / 3) continue;
      const e = diffAt(pa, pb, pw, ph, dx, dy, stride) + 0.02 * (Math.abs(dx) + Math.abs(dy)) * scale;
      if (e < m.err) m = { dx, dy, err: e };
    }
    return m;
  };
  let start = { dx: 0, dy: 0 };
  if (radius > 6) {
    const ha = half(a, w, h);
    const hb = half(b, w, h);
    const c = look(0, 0, Math.ceil(radius / 2), ha, hb, w >> 1, h >> 1, 2, 1);
    start = { dx: c.dx * 2, dy: c.dy * 2 };
  }
  const f = look(start.dx, start.dy, radius > 6 ? 2 : radius, a, b, w, h, 1, 1);
  Object.assign(best, f);
  return { dx: best.dx, dy: best.dy, err: diffAt(a, b, w, h, best.dx, best.dy), err0: diffAt(a, b, w, h, 0, 0) };
}

/**
 * Whether the camera moved between two looks. First the move of the whole picture is found; then the picture is cut
 * into blocks and each block with some detail is checked both ways. Food, hands and tongs move inside a tripod shot,
 * but the board, bowl and background around them stay put, so blocks still line up unmoved. A moving camera shifts
 * every part alike, so most blocks line up only once moved.
 */
export function cameraStep(a, b, w, h) {
  const s = shiftBetween(a, b, w, h, SHAKE.blocks.radius);
  if (Math.max(Math.abs(s.dx), Math.abs(s.dy)) < SHAKE.step) return false;
  const { cols, rows, detail, match, min } = SHAKE.blocks;
  const bw = Math.floor(w / cols);
  const bh = Math.floor(h / rows);
  const blockDiff = (x0, y0, x1, y1, dx, dy) => {
    let e = 0;
    let n = 0;
    for (let y = Math.max(y0, dy); y < Math.min(y1, h + dy); y++) for (let x = Math.max(x0, dx); x < Math.min(x1, w + dx); x++) {
      e += Math.abs(a[y * w + x] - b[(y - dy) * w + x - dx]);
      n++;
    }
    return n ? e / n : 255;
  };
  let moved = 0;
  let still = 0;
  for (let by = 0; by < rows; by++) for (let bx = 0; bx < cols; bx++) {
    const x0 = bx * bw;
    const y0 = by * bh;
    const x1 = x0 + bw;
    const y1 = y0 + bh;
    let t = 0;
    let t2 = 0;
    let n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = a[y * w + x]; t += v; t2 += v * v; n++; }
    if (!n || Math.sqrt(t2 / n - (t / n) ** 2) < detail) continue; // a plain board or wall: no clue
    if (blockDiff(x0, y0, x1, y1, 0, 0) <= match) still++;
    else if (blockDiff(x0, y0, x1, y1, s.dx, s.dy) <= match) moved++;
  }
  return moved >= min && moved > 2 * still;
}

/** Whether the camera moves inside a shot: { moves, share } from its grey pictures. */
export function cameraMoves(frames, w, h) {
  if (frames.length < 3) return { moves: false, share: 0 };
  const gap = Math.min(SHAKE.gap, frames.length - 1);
  let moving = 0;
  let looks = 0;
  for (let i = gap; i < frames.length; i++, looks++) if (cameraStep(frames[i - gap], frames[i], w, h)) moving++;
  const share = moving / looks;
  return { moves: share >= SHAKE.share, share: Math.round(share * 100) / 100 };
}

/** Whether cutting from picture `a` to `b` jolts: the same view moved a little. */
export function isJolt(a, b, w, h) {
  const s = shiftBetween(a, b, w, h, SHAKE.search);
  const moved = Math.max(Math.abs(s.dx), Math.abs(s.dy));
  return { jolt: moved >= SHAKE.minShift && s.err <= SHAKE.match && s.err <= SHAKE.gain * s.err0, ...s };
}

/**
 * Warnings for one output, as plain sentences: cuts that jolt (two shots of the same view framed a little apart). A
 * swipe hides a cut, so swiped cuts are not checked. Shake inside a shot is found and steadied before the parts are
 * joined (steady.mjs); only a shot the editor keeps as filmed (`steady: false`) is not.
 */
export async function shakeWarnings(plan, name, sourceRoot, tmpDir) {
  const segs = plan.outputs[name].segments ?? [];
  const frame = OUTPUTS[name];
  const warnings = [];
  const ends = [];
  for (const [i, s] of segs.entries()) {
    const clip = plan.clips.find((c) => c.angle === s.angle && c.file === s.file);
    const src = path.join(sourceRoot, s.angle, s.file);
    const tmp = path.join(tmpDir, `shake-${i}.raw`);
    const g = await greyFrames(src, s, clip, tmp, { frame });
    const at = `${name} segment ${i + 1} (${s.angle}/${s.file} ${s.start}-${s.end}s${s.subject ? `, ${s.subject}` : ''})`;
    // One grey pixel covers (crop width / SHAKE.width) source pixels, each shown at the scale the picture is drawn at.
    const area = resolveCrop(s.crop, clip.width, clip.height, frame);
    const onScreen = (area.width / SHAKE.width) * screenScale(area, clip, frame);
    const prev = ends[i - 1];
    if (prev && s.transition !== 'swipe' && g.frames.length && prev.frame && prev.w === g.w && prev.h === g.h) {
      const j = isJolt(prev.frame, g.frames[0], g.w, g.h);
      if (j.jolt) {
        warnings.push(`${at}: the cut from segment ${i} jolts: it is the same view moved about ${Math.round(Math.max(Math.abs(j.dx), Math.abs(j.dy)) * onScreen)}px, so it looks like the camera shook. Use one of the two shots, frame them exactly alike, or make one clearly tighter.`);
      }
    }
    const last = g.frames.length ? g.frames[g.frames.length - 1] : null;
    ends[i] = { frame: last, w: g.w, h: g.h };
  }
  return warnings;
}
