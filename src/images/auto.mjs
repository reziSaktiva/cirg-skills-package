// Picks photos and crop centres for the eight roles without looking at the pictures:
// it scores each photo (sharpness, exposure) and finds where the detail is.
// The result is written into the normal crop plan, so editing and --only work the same.
import sharp from 'sharp';
import path from 'node:path';

const SIZE = 384;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** { file, score, spread, cx, cy, landscape } for one photo. cx,cy are 0..1; spread is how much of the frame has detail. */
export async function analyzePhoto(file, name = path.basename(file)) {
  const { data, info } = await sharp(file, { failOn: 'none' }).rotate().resize(SIZE, SIZE, { fit: 'inside' })
    .greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  let sum = 0;
  for (const v of data) sum += v;
  const mean = sum / data.length / 255;
  const grad = new Float32Array(w * h);
  let gSum = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const g = Math.abs(data[i + 1] - data[i - 1]) + Math.abs(data[i + w] - data[i - w]);
      grad[i] = g;
      gSum += g;
    }
  }
  const gMean = gSum / (w * h);
  const threshold = gMean * 1.5;
  let wSum = 0, wx = 0, wy = 0, strong = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const g = grad[y * w + x];
      if (g > threshold) { strong++; wSum += g; wx += g * x; wy += g * y; }
    }
  }
  const exposure = mean < 0.15 || mean > 0.9 ? 0.5 : mean < 0.22 || mean > 0.85 ? 0.8 : 1;
  return {
    file: name,
    score: gMean * exposure,
    spread: strong / (w * h),
    cx: wSum ? wx / wSum / w : 0.5,
    cy: wSum ? wy / wSum / h : 0.5,
    landscape: w >= h,
  };
}

const focusOf = (a) => ({ x: Math.round(clamp(a.cx, 0.15, 0.85) * 100) / 100, y: Math.round(clamp(a.cy, 0.15, 0.85) * 100) / 100 });

/**
 * Chooses a photo per role. Returns { outputs: { role: { source, focus } }, ingredientCandidate }.
 * The ingredient image needs labels, so it is only suggested (its source stays empty until labels exist).
 */
export function assignRoles(analyses, kinds = {}) {
  if (!analyses.length) return { outputs: {}, ingredientCandidate: null };
  const byName = (name) => (name ? analyses.find((a) => a.file === name) : null);
  const ranked = [...analyses].sort((a, b) => b.score - a.score);
  // Photo kinds named by the editor or the agent win over the guesses below.
  // A photo the editor named is taken: the guesses for the other roles skip it.
  const taken = new Set([kinds.closeUp, kinds.wide, kinds.side, kinds.flat].map(byName).filter(Boolean));
  const free = ranked.filter((a) => !taken.has(a));
  const main = byName(kinds.closeUp) ?? free[0] ?? ranked[0];
  const rest = free.filter((a) => a !== main);
  const decent = rest.filter((a) => a.score >= main.score * 0.5);
  const tiktok = byName(kinds.wide) ?? [...decent].sort((a, b) => a.spread - b.spread)[0] ?? main;
  const featured = byName(kinds.side) ?? rest.find((a) => a !== tiktok && a.landscape) ?? rest.find((a) => a !== tiktok) ?? main;
  const pool = rest.filter((a) => a !== tiktok && a !== featured && a.landscape);
  const wide = byName(kinds.flat) ?? [...pool].sort((a, b) => b.spread - a.spread)[0] ?? null;
  const ingredientCandidate = kinds.flat ? wide : wide && wide.spread >= main.spread ? wide : null;
  const pick = (a) => ({ source: a.file, focus: focusOf(a) });
  return {
    outputs: {
      pinterest: pick(main),
      'pinterest-hidden': pick(main),
      story: pick(main),
      'instagram-post': pick(main),
      cover: pick(main),
      'tiktok-cover': pick(tiktok),
      featured: pick(featured),
    },
    ingredientCandidate: ingredientCandidate?.file ?? null,
  };
}
