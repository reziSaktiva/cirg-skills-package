// Caption pictures for the video: transparent PNGs drawn as outlined SVG paths (like the image command),
// overlaid by ffmpeg in render.mjs. Each style uses the team's CapCut font when its file is in the work
// folder's fonts/ (see fonts.mjs), else the bundled Khula Bold.
import sharp from 'sharp';
import { loadFont, measureText, textPath } from '../images/text.mjs';
import { OUTPUTS } from './plan.mjs';
import { FALLBACK } from './fonts.mjs';
import { RECIPE_STYLE, recipeLines, recipeSize, wrap } from './wrap.mjs';

// Measured on the team's finished reel (1080x1920): yellow-green fill, thick black outline, centred
// in the lower third; ingredient labels on a curve near the top with a yellow verb tag ("Add") above.
export const CAPTION_STYLE = {
  font: FALLBACK,
  yellow: '#E8F800',
  stroke: '#000000',
  step: { size: 72, letterSpacing: 0, strokeWidth: 11, letterEdge: 4, maxWidth: 880, centerY: 1430, lineHeight: 82 },
  // Story subtitles, measured on the team's story: white capitals with a thin black edge and a soft shadow, the
  // word being spoken in yellow, two or three words at a time, centred low in the picture.
  subtitle: { size: 87, letterSpacing: -0.05, lineHeight: 96, centerY: 1500, maxWidth: 940, strokeWidth: 10, color: '#FFFFFF', yellow: '#FFFF00', shadowBlur: 9, shadowOpacity: 0.75 },
  label: { size: 68, strokeWidth: 11, color: '#FFFFFF', apexY: 372, radius: 1100, maxWidth: 900, tagSize: 54, tagLetterSpacing: 0, tagCenterY: 262 },
  // With the team's title font (Montra) in fonts/: fitted to the reference reel's titles and "Add" tag (sizes in px,
  // letter spacing as a share of the size, as CapCut spaces them). `bold` thickens the letters by that stroke width
  // (CapCut draws Montra heavier), and the wider outline then joins between letters into one band around each word,
  // as in the team's reel, instead of ringing each letter on its own.
  titleFont: { step: { size: 67, letterSpacing: 0.06, bold: 2, strokeWidth: 17, lineHeight: 70, centerY: 1426 }, label: { tagSize: 70, tagLetterSpacing: 0.05, tagCenterY: 249 } },
  // With the team's label font (SF Pro Text Medium): fitted to the reference reel's "Softened butter" (same width,
  // height and curve): larger than the "Add" tag, letters a little tighter and heavier, on a steeper curve.
  labelFont: { label: { size: 86, letterSpacing: -0.035, bold: 2, nameStrokeWidth: 15, radius: 650, apexY: 378 } },
  // The website on the end card (COOKITREALGOOD.COM) in SF Pro Text Medium, as the team asked: the step caption's yellow,
  // black band and letter edges, and the same zoom-out, fitted to about the width the Montra version had.
  website: { size: 68, letterSpacing: 0.02, bold: 3, strokeWidth: 17, lineHeight: 70, centerY: 1426 },
};

/** The end card's website, drawn in the label font (SF Pro) instead of the title font. */
export const isWebsite = (c) => (c.style ?? 'step') === 'step' && typeof c.text === 'string' && /^\s*cookitrealgood\.com\s*$/i.test(c.text);

/** The step and label settings for these fonts: the Montra and SF Pro fits for the fonts that are files, else the Khula ones. */
const styleFor = (fonts, name) => ({
  ...CAPTION_STYLE[name],
  ...(fonts.title !== FALLBACK && CAPTION_STYLE.titleFont[name]),
  ...(fonts.label !== FALLBACK && CAPTION_STYLE.labelFont[name]),
});

export const CAPTION_STYLES = ['step', 'label', 'subtitle'];

const strokeGroup = (paths, width) => `<g fill="none" stroke="${CAPTION_STYLE.stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round">${paths}</g>`;
const hasGlyph = (font, ch) => loadFont(font.family, font.weight).charToGlyphIndex(ch) !== 0;

/** A line of text as paths. A font without a degree sign (Khula) gets "°" drawn as a ring beside the text. */
function lineParts(font, text, size, cx, baseline, letterSpacing = 0) {
  const parts = hasGlyph(font, '°') ? [text] : text.split('°');
  const ring = size * 0.32;
  const widths = parts.map((t) => (t ? measureText({ ...font, text: t, size, letterSpacing }) : 0));
  const total = widths.reduce((a, w) => a + w, 0) + ring * (parts.length - 1);
  let x = cx - total / 2;
  const out = { paths: [], glyphs: [], rings: [], missing: [] };
  parts.forEach((t, i) => {
    if (t) {
      const p = textPath({ ...font, text: t, size, x, y: baseline, anchor: 'start', letterSpacing });
      out.paths.push(`<path d="${p.d}"/>`);
      out.glyphs.push(...p.glyphs);
      out.missing.push(...p.missing);
    }
    x += widths[i];
    if (i < parts.length - 1) { out.rings.push({ x: x + ring / 2, y: baseline - size * 0.62, r: size * 0.15, w: size * 0.1 }); x += ring; }
  });
  return out;
}

function stepSvg(fonts, text, { website = false } = {}, frame = OUTPUTS.reel) {
  // The website uses SF Pro when its file is there; otherwise it stays a plain step caption.
  const sf = website && fonts.label && fonts.label !== FALLBACK;
  const font = sf ? fonts.label : fonts.title;
  const s = sf ? { ...CAPTION_STYLE.step, ...CAPTION_STYLE.website } : styleFor(fonts, 'step');
  const ls = s.size * s.letterSpacing;
  const lines = wrap(font, text, s.size, s.maxWidth, ls);
  const missing = new Set();
  const paths = [];
  const glyphs = [];
  const rings = [];
  lines.forEach((ln, i) => {
    const y = s.centerY + (i - (lines.length - 1) / 2) * s.lineHeight + s.size * 0.35;
    const p = lineParts(font, ln, s.size, frame.width / 2, y, ls);
    p.missing.forEach((m) => missing.add(m));
    paths.push(...p.paths);
    glyphs.push(...p.glyphs);
    rings.push(...p.rings);
  });
  const outline = paths.join('') + rings.map((r) => `<circle cx="${r.x}" cy="${r.y}" r="${r.r}" stroke-width="${r.w}"/>`).join('');
  // Each letter, in order, gets its own black edge and then its fill, so a letter that sits close to the one before
  // still shows a full black border between them instead of the two fills running together.
  const bold = s.bold ?? 0;
  const yellow = CAPTION_STYLE.yellow;
  const letters = glyphs.map((d) => `<path d="${d}" fill="none" stroke="${CAPTION_STYLE.stroke}" stroke-width="${bold + 2 * s.letterEdge}"/><path d="${d}" fill="${yellow}"${bold ? ` stroke="${yellow}" stroke-width="${bold}"` : ''}/>`);
  const ringFill = rings.map((r) => `<circle cx="${r.x}" cy="${r.y}" r="${r.r}" fill="none" stroke="${yellow}" stroke-width="${r.w + bold}"/>`);
  return { body: strokeGroup(outline, s.strokeWidth) + `<g stroke-linejoin="round">${letters.join('')}${ringFill.join('')}</g>`, missing };
}

/**
 * An ingredient label: its letters along a circle. Without `rim` that is the team's curve near the top of the picture
 * (one label at a time, the verb tag above it). With `rim` ({ x, y, radius, angle }: a bowl seen from above, its centre
 * and radius in the 1080x1920 video, and where on the rim the label sits in degrees, 0 = top, negative = left), the
 * label runs along the bowl's edge, as in the team's reels where each ingredient joins the others around the bowl.
 */
// Measured on the salmon reel's spice bowl: rim labels are about two thirds the size of the label at the top.
export const RIM_SCALE = 0.65;

function labelSvg(fonts, text, prefix, rim, frame = OUTPUTS.reel) {
  const s = styleFor(fonts, 'label');
  const font = fonts.label;
  const missing = new Set();
  const cx = frame.width / 2;
  const circle = rim
    ? { x: rim.x, y: rim.y, r: rim.radius, a: (rim.angle * Math.PI) / 180 }
    : { x: cx, y: s.apexY + s.radius, r: s.radius, a: 0 };
  let size = rim ? s.size * RIM_SCALE : s.size; // the team's rim labels are smaller than the one at the top
  const spacing = s.letterSpacing ?? 0; // a share of the size, as in the step style
  const width = measureText({ ...font, text, size, letterSpacing: size * spacing });
  const maxWidth = rim ? Math.min(s.maxWidth, rim.radius * 2.2) : s.maxWidth; // a label on a rim stays within about a third of it
  if (width > maxWidth) size *= maxWidth / width;
  const ls = size * spacing;
  const glyphs = [];
  const total = measureText({ ...font, text, size, letterSpacing: ls });
  // A rim label whose ends (half its width along the arc, plus half a letter) leave the picture would be cut off.
  const off = rim && [-1, 1].some((side) => {
    const t = circle.a + (side * total) / 2 / circle.r;
    const x = circle.x + circle.r * Math.sin(t);
    const y = circle.y - circle.r * Math.cos(t);
    const pad = size * 0.5;
    return x < pad || x > frame.width - pad || y < pad || y > frame.height - pad;
  });
  [...text].forEach((ch, i) => {
    if (!ch.trim()) return;
    const before = measureText({ ...font, text: text.slice(0, i), size, letterSpacing: ls }) + (i ? ls : 0);
    const mid = before + measureText({ ...font, text: ch, size }) / 2 - total / 2;
    const theta = circle.a + mid / circle.r;
    const x = circle.x + circle.r * Math.sin(theta);
    const y = circle.y - circle.r * Math.cos(theta);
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
  const bold = s.bold ? ` stroke="${s.color}" stroke-width="${s.bold}" stroke-linejoin="round"` : '';
  return { body: strokeGroup(all, s.nameStrokeWidth ?? s.strokeWidth) + `<g fill="${s.color}"${bold}>${all}</g>` + tag, missing, off };
}

/** A story subtitle: the words in capitals, word number `highlight` (from 0) in yellow, the rest white. */
function subtitleSvg(fonts, text, highlight, frame = OUTPUTS.reel) {
  const s = CAPTION_STYLE.subtitle;
  const font = fonts.subtitle ?? FALLBACK;
  const upper = text.toUpperCase();
  const ls = s.size * s.letterSpacing;
  const lines = wrap(font, upper, s.size, s.maxWidth, ls);
  const missing = new Set();
  const edges = [];
  const fills = [];
  let n = 0;
  const space = measureText({ ...font, text: 'A A', size: s.size, letterSpacing: ls }) - measureText({ ...font, text: 'AA', size: s.size, letterSpacing: ls });
  lines.forEach((ln, i) => {
    const words = ln.split(' ');
    const widths = words.map((w) => measureText({ ...font, text: w, size: s.size, letterSpacing: ls }));
    let x = frame.width / 2 - (widths.reduce((a, w) => a + w, 0) + space * (words.length - 1)) / 2;
    const y = s.centerY + (i - (lines.length - 1) / 2) * s.lineHeight + s.size * 0.36;
    words.forEach((w, j) => {
      const p = textPath({ ...font, text: w, size: s.size, x, y, anchor: 'start', letterSpacing: ls });
      p.missing.forEach((m) => missing.add(m));
      edges.push(`<path d="${p.d}"/>`);
      fills.push(`<path d="${p.d}" fill="${n === highlight ? s.yellow : s.color}"/>`);
      x += widths[j] + space;
      n++;
    });
  });
  const shadow = `<filter id="sh" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="${s.shadowBlur}"/></filter>`;
  const edge = edges.join('');
  return {
    body: `<defs>${shadow}</defs><g filter="url(#sh)" opacity="${s.shadowOpacity}" fill="#000" stroke="#000" stroke-width="${s.strokeWidth * 2}" stroke-linejoin="round">${edge}</g>` +
      strokeGroup(edge, s.strokeWidth) + fills.join(''),
    missing,
  };
}

/** A full video caption: the recipe's words in white capitals top-left, over a soft shadow (RECIPE_STYLE). */
function recipeSvg(text) {
  const s = RECIPE_STYLE;
  const size = recipeSize();
  const missing = new Set();
  const paths = recipeLines(text).map((line, i) => {
    const p = textPath({ ...s.font, text: line, size, x: s.x, y: s.top + s.capHeight + i * s.lineHeight, anchor: 'start' });
    p.missing.forEach((m) => missing.add(m));
    return `<path d="${p.d}"/>`;
  }).join('');
  const { dx, dy, blur, opacity } = s.shadow;
  return {
    body: `<defs><filter id="sh" x="-5%" y="-20%" width="110%" height="140%"><feGaussianBlur stdDeviation="${blur}"/></filter></defs>` +
      `<g transform="translate(${dx} ${dy})"><g filter="url(#sh)" fill="#000" opacity="${opacity}">${paths}</g></g><g fill="${s.color}">${paths}</g>`,
    missing,
  };
}

// The team's time-skip mark: a small blue clock, centred, its hands spinning, over a wait (the soak, the bake).
export const CLOCK_STYLE = { size: 220, blue: '#1E88E5', dark: '#0D3C78', turnsPerSecond: 2 };

/**
 * The clock icon as one PNG per video frame for `seconds`: the minute hand makes CLOCK_STYLE.turnsPerSecond turns a
 * second, the hour hand a twelfth of that. Returns { frames: [png], left, top }.
 */
export async function renderClock(seconds, frame = OUTPUTS.reel) {
  const c = CLOCK_STYLE;
  const n = Math.max(1, Math.round(seconds * frame.fps));
  const h = c.size / 2;
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    const r1 = h * 0.62, r2 = h * (i % 3 ? 0.68 : 0.72);
    return `<line x1="${h + r1 * Math.sin(a)}" y1="${h - r1 * Math.cos(a)}" x2="${h + r2 * Math.sin(a)}" y2="${h - r2 * Math.cos(a)}" stroke="${c.blue}" stroke-width="${i % 3 ? 4 : 7}" stroke-linecap="round"/>`;
  }).join('');
  const hand = (deg, len, w) => `<line x1="${h}" y1="${h}" x2="${h}" y2="${h - len}" stroke="${c.dark}" stroke-width="${w}" stroke-linecap="round" transform="rotate(${deg.toFixed(2)} ${h} ${h})"/>`;
  const frames = [];
  for (let i = 0; i < n; i++) {
    const minute = (i / frame.fps) * c.turnsPerSecond * 360;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${c.size}" height="${c.size}">` +
      `<circle cx="${h}" cy="${h}" r="${h - 4}" fill="${c.blue}"/><circle cx="${h}" cy="${h}" r="${h * 0.8}" fill="#FFFFFF"/>${ticks}` +
      `${hand(minute / 12, h * 0.36, 11)}${hand(minute, h * 0.56, 8)}<circle cx="${h}" cy="${h}" r="9" fill="${c.dark}"/></svg>`;
    frames.push(await sharp(Buffer.from(svg)).png().toBuffer());
  }
  return { frames, left: Math.round(frame.width / 2 - h), top: Math.round(frame.height / 2 - h) };
}

/** The words of a subtitle as they are counted for `highlight`. */
export const subtitleWords = (text) => text.split(/\s+/).filter(Boolean);

/**
 * Draws one caption. fonts: { title, label, subtitle } as captionFonts() gives them (default: the bundled font).
 * Returns { png, left, top, width, height } trimmed to the drawn pixels.
 */
export async function renderCaption(c, fonts = { title: FALLBACK, label: FALLBACK }, frame = OUTPUTS.reel) {
  const style = c.style ?? 'step';
  const { body, missing, off } = frame.recipeCaptions ? recipeSvg(c.text) : style === 'label' ? labelSvg(fonts, c.text, c.prefix, c.rim, frame) : style === 'subtitle' ? subtitleSvg(fonts, c.text, c.highlight, frame) : stepSvg(fonts, c.text, { website: isWebsite(c) }, frame);
  if (missing.size) throw new Error(`The caption font has no glyph for: ${[...missing].join(' ')} (in "${c.text}"). Change that character.`);
  if (off) throw new Error(`The label "${c.text}" runs off the picture at rim angle ${c.rim.angle}. Use an angle closer to 0 or a smaller radius.`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${frame.width}" height="${frame.height}">${body}</svg>`;
  const { data, info } = await sharp(Buffer.from(svg)).trim().png().toBuffer({ resolveWithObject: true });
  return { png: data, left: Math.max(0, -(info.trimOffsetLeft ?? 0)), top: Math.max(0, -(info.trimOffsetTop ?? 0)), width: info.width, height: info.height };
}
