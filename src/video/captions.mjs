// Caption pictures for the video: transparent PNGs drawn from the bundled brand font
// (outlined SVG paths, like the image command), overlaid by ffmpeg in render.mjs.
import sharp from 'sharp';
import { measureText, textPath } from '../images/text.mjs';
import { OUT } from './plan.mjs';

// Measured on the team's finished reel (1080x1920): yellow-green fill, thick black outline, centred
// in the lower third; ingredient labels on a curve near the top with a yellow "Add" tag above.
export const CAPTION_STYLE = {
  font: { family: 'Khula', weight: 700 },
  yellow: '#E8F800',
  stroke: '#000000',
  step: { size: 72, strokeWidth: 11, maxWidth: 880, centerY: 1430, lineHeight: 82 },
  label: { size: 68, strokeWidth: 11, color: '#FFFFFF', apexY: 372, radius: 1100, maxWidth: 900, tagSize: 54, tagCenterY: 262 },
};

export const CAPTION_STYLES = ['step', 'label'];

/** Greedy line wrap at maxWidth; explicit \n in the text always breaks. */
function wrap(text, size, maxWidth) {
  const lines = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && measureText({ ...CAPTION_STYLE.font, text: next, size }) > maxWidth) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

const strokeGroup = (paths, width) => `<g fill="none" stroke="${CAPTION_STYLE.stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round">${paths}</g>`;

/** Khula has no degree sign, so "°" is drawn as a ring beside the text (ring: x, y of its centre, radius, line width). */
function lineParts(text, size, cx, baseline) {
  const parts = text.split('°');
  const ring = size * 0.32;
  const widths = parts.map((t) => (t ? measureText({ ...CAPTION_STYLE.font, text: t, size }) : 0));
  const total = widths.reduce((a, w) => a + w, 0) + ring * (parts.length - 1);
  let x = cx - total / 2;
  const out = { paths: [], rings: [], missing: [] };
  parts.forEach((t, i) => {
    if (t) {
      const p = textPath({ ...CAPTION_STYLE.font, text: t, size, x, y: baseline, anchor: 'start' });
      out.paths.push(`<path d="${p.d}"/>`);
      out.missing.push(...p.missing);
    }
    x += widths[i];
    if (i < parts.length - 1) { out.rings.push({ x: x + ring / 2, y: baseline - size * 0.62, r: size * 0.15, w: size * 0.1 }); x += ring; }
  });
  return out;
}

function stepSvg(text) {
  const s = CAPTION_STYLE.step;
  const lines = wrap(text, s.size, s.maxWidth);
  const missing = new Set();
  const paths = [];
  const rings = [];
  lines.forEach((ln, i) => {
    const y = s.centerY + (i - (lines.length - 1) / 2) * s.lineHeight + s.size * 0.35;
    const p = lineParts(ln, s.size, OUT.width / 2, y);
    p.missing.forEach((m) => missing.add(m));
    paths.push(...p.paths);
    rings.push(...p.rings);
  });
  const outline = paths.join('') + rings.map((r) => `<circle cx="${r.x}" cy="${r.y}" r="${r.r}" stroke-width="${r.w}"/>`).join('');
  const fill = paths.join('') + rings.map((r) => `<circle cx="${r.x}" cy="${r.y}" r="${r.r}" fill="none" stroke="${CAPTION_STYLE.yellow}" stroke-width="${r.w}"/>`).join('');
  return { body: strokeGroup(outline, s.strokeWidth) + `<g fill="${CAPTION_STYLE.yellow}">${fill}</g>`, missing };
}

function labelSvg(text, prefix) {
  const s = CAPTION_STYLE.label;
  const missing = new Set();
  const cx = OUT.width / 2;
  let size = s.size;
  const width = measureText({ ...CAPTION_STYLE.font, text, size });
  if (width > s.maxWidth) size *= s.maxWidth / width;
  const glyphs = [];
  const total = measureText({ ...CAPTION_STYLE.font, text, size });
  [...text].forEach((ch, i) => {
    if (!ch.trim()) return;
    const before = measureText({ ...CAPTION_STYLE.font, text: text.slice(0, i), size });
    const mid = before + measureText({ ...CAPTION_STYLE.font, text: ch, size }) / 2 - total / 2;
    const theta = mid / s.radius;
    const x = cx + s.radius * Math.sin(theta);
    const y = s.apexY + s.radius * (1 - Math.cos(theta));
    const p = textPath({ ...CAPTION_STYLE.font, text: ch, size, x: 0, y: 0, anchor: 'middle' });
    p.missing.forEach((m) => missing.add(m));
    glyphs.push(`<path transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${((theta * 180) / Math.PI).toFixed(3)})" d="${p.d}"/>`);
  });
  let tag = '';
  if (prefix) {
    const t = textPath({ ...CAPTION_STYLE.font, text: prefix, size: s.tagSize, x: cx, y: s.tagCenterY + s.tagSize * 0.35, anchor: 'middle' });
    t.missing.forEach((m) => missing.add(m));
    tag = strokeGroup(`<path d="${t.d}"/>`, s.strokeWidth) + `<path d="${t.d}" fill="${CAPTION_STYLE.yellow}"/>`;
  }
  const all = glyphs.join('');
  return { body: strokeGroup(all, s.strokeWidth) + `<g fill="${s.color}">${all}</g>` + tag, missing };
}

/** Draws one caption. Returns { png, left, top, width, height } trimmed to the drawn pixels. */
export async function renderCaption(c) {
  const style = c.style ?? 'step';
  const { body, missing } = style === 'label' ? labelSvg(c.text, c.prefix) : stepSvg(c.text);
  if (missing.size) throw new Error(`The caption font has no glyph for: ${[...missing].join(' ')} (in "${c.text}"). Change that character.`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${OUT.width}" height="${OUT.height}">${body}</svg>`;
  const { data, info } = await sharp(Buffer.from(svg)).trim().png().toBuffer({ resolveWithObject: true });
  return { png: data, left: Math.max(0, -(info.trimOffsetLeft ?? 0)), top: Math.max(0, -(info.trimOffsetTop ?? 0)), width: info.width, height: info.height };
}
