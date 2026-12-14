// Caption pictures for the video: transparent PNGs drawn as outlined SVG paths (like the image command),
// overlaid by ffmpeg in render.mjs. Each style uses the team's CapCut font when its file is in the work
// folder's fonts/ (see fonts.mjs), else the bundled Khula Bold.
import sharp from 'sharp';
import { loadFont, measureText, textPath } from '../images/text.mjs';
import { OUT } from './plan.mjs';
import { FALLBACK } from './fonts.mjs';

// Measured on the team's finished reel (1080x1920): yellow-green fill, thick black outline, centred
// in the lower third; ingredient labels on a curve near the top with a yellow verb tag ("Add") above.
export const CAPTION_STYLE = {
  font: FALLBACK,
  yellow: '#E8F800',
  stroke: '#000000',
  step: { size: 72, letterSpacing: 0, strokeWidth: 11, maxWidth: 880, centerY: 1430, lineHeight: 82 },
  label: { size: 68, strokeWidth: 11, color: '#FFFFFF', apexY: 372, radius: 1100, maxWidth: 900, tagSize: 54, tagLetterSpacing: 0, tagCenterY: 262 },
  // With the team's title font (Montra) in fonts/: fitted to the reference reel's titles and "Add" tag (sizes in px,
  // letter spacing as a share of the size, as CapCut spaces them).
  titleFont: { step: { size: 63, letterSpacing: 0.11, centerY: 1426 }, label: { tagSize: 70, tagLetterSpacing: 0.05, tagCenterY: 249 } },
  // With the team's label font (SF Pro Text Medium): fitted to the reference reel's ingredient name (same height and
  // width, no extra letter spacing).
  labelFont: { label: { size: 81 } },
};

/** The step and label settings for these fonts: the Montra and SF Pro fits for the fonts that are files, else the Khula ones. */
const styleFor = (fonts, name) => ({
  ...CAPTION_STYLE[name],
  ...(fonts.title !== FALLBACK && CAPTION_STYLE.titleFont[name]),
  ...(fonts.label !== FALLBACK && CAPTION_STYLE.labelFont[name]),
});

export const CAPTION_STYLES = ['step', 'label'];

/** Greedy line wrap at maxWidth; explicit \n in the text always breaks. */
function wrap(font, text, size, maxWidth, letterSpacing = 0) {
  const lines = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && measureText({ ...font, text: next, size, letterSpacing }) > maxWidth) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

const strokeGroup = (paths, width) => `<g fill="none" stroke="${CAPTION_STYLE.stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round">${paths}</g>`;
const hasGlyph = (font, ch) => loadFont(font.family, font.weight).charToGlyphIndex(ch) !== 0;

/** A line of text as paths. A font without a degree sign (Khula) gets "°" drawn as a ring beside the text. */
function lineParts(font, text, size, cx, baseline, letterSpacing = 0) {
  const parts = hasGlyph(font, '°') ? [text] : text.split('°');
  const ring = size * 0.32;
  const widths = parts.map((t) => (t ? measureText({ ...font, text: t, size, letterSpacing }) : 0));
  const total = widths.reduce((a, w) => a + w, 0) + ring * (parts.length - 1);
  let x = cx - total / 2;
  const out = { paths: [], rings: [], missing: [] };
  parts.forEach((t, i) => {
    if (t) {
      const p = textPath({ ...font, text: t, size, x, y: baseline, anchor: 'start', letterSpacing });
      out.paths.push(`<path d="${p.d}"/>`);
      out.missing.push(...p.missing);
    }
    x += widths[i];
    if (i < parts.length - 1) { out.rings.push({ x: x + ring / 2, y: baseline - size * 0.62, r: size * 0.15, w: size * 0.1 }); x += ring; }
  });
  return out;
}

function stepSvg(fonts, text) {
  const font = fonts.title;
  const s = styleFor(fonts, 'step');
  const ls = s.size * s.letterSpacing;
  const lines = wrap(font, text, s.size, s.maxWidth, ls);
  const missing = new Set();
  const paths = [];
  const rings = [];
  lines.forEach((ln, i) => {
    const y = s.centerY + (i - (lines.length - 1) / 2) * s.lineHeight + s.size * 0.35;
    const p = lineParts(font, ln, s.size, OUT.width / 2, y, ls);
    p.missing.forEach((m) => missing.add(m));
    paths.push(...p.paths);
    rings.push(...p.rings);
  });
  const outline = paths.join('') + rings.map((r) => `<circle cx="${r.x}" cy="${r.y}" r="${r.r}" stroke-width="${r.w}"/>`).join('');
  const fill = paths.join('') + rings.map((r) => `<circle cx="${r.x}" cy="${r.y}" r="${r.r}" fill="none" stroke="${CAPTION_STYLE.yellow}" stroke-width="${r.w}"/>`).join('');
  return { body: strokeGroup(outline, s.strokeWidth) + `<g fill="${CAPTION_STYLE.yellow}">${fill}</g>`, missing };
}

function labelSvg(fonts, text, prefix) {
  const s = styleFor(fonts, 'label');
  const font = fonts.label;
  const missing = new Set();
  const cx = OUT.width / 2;
  let size = s.size;
  const width = measureText({ ...font, text, size });
  if (width > s.maxWidth) size *= s.maxWidth / width;
  const glyphs = [];
  const total = measureText({ ...font, text, size });
  [...text].forEach((ch, i) => {
    if (!ch.trim()) return;
    const before = measureText({ ...font, text: text.slice(0, i), size });
    const mid = before + measureText({ ...font, text: ch, size }) / 2 - total / 2;
    const theta = mid / s.radius;
    const x = cx + s.radius * Math.sin(theta);
    const y = s.apexY + s.radius * (1 - Math.cos(theta));
    const p = textPath({ ...font, text: ch, size, x: 0, y: 0, anchor: 'middle' });
    p.missing.forEach((m) => missing.add(m));
    glyphs.push(`<path transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${((theta * 180) / Math.PI).toFixed(3)})" d="${p.d}"/>`);
  });
  let tag = '';
  if (prefix) {
    const t = textPath({ ...fonts.title, text: prefix, size: s.tagSize, x: cx, y: s.tagCenterY + s.tagSize * 0.35, anchor: 'middle', letterSpacing: s.tagSize * s.tagLetterSpacing });
    t.missing.forEach((m) => missing.add(m));
    tag = strokeGroup(`<path d="${t.d}"/>`, s.strokeWidth) + `<path d="${t.d}" fill="${CAPTION_STYLE.yellow}"/>`;
  }
  const all = glyphs.join('');
  return { body: strokeGroup(all, s.strokeWidth) + `<g fill="${s.color}">${all}</g>` + tag, missing };
}

/**
 * Draws one caption. fonts: { title, label } as captionFonts() gives them (default: the bundled font).
 * Returns { png, left, top, width, height } trimmed to the drawn pixels.
 */
export async function renderCaption(c, fonts = { title: FALLBACK, label: FALLBACK }) {
  const style = c.style ?? 'step';
  const { body, missing } = style === 'label' ? labelSvg(fonts, c.text, c.prefix) : stepSvg(fonts, c.text);
  if (missing.size) throw new Error(`The caption font has no glyph for: ${[...missing].join(' ')} (in "${c.text}"). Change that character.`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${OUT.width}" height="${OUT.height}">${body}</svg>`;
  const { data, info } = await sharp(Buffer.from(svg)).trim().png().toBuffer({ resolveWithObject: true });
  return { png: data, left: Math.max(0, -(info.trimOffsetLeft ?? 0)), top: Math.max(0, -(info.trimOffsetTop ?? 0)), width: info.width, height: info.height };
}
