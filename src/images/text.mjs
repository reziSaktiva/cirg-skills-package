// Turns text into outlined SVG paths using the bundled brand fonts, so the
// output never depends on fonts installed on the machine.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';

export const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/cirg-image-edit');
const FONT_DIR = path.join(SKILL_DIR, 'assets', 'fonts');

// family -> weight -> file. The pattern files name a family and a weight.
const FONT_FILES = {
  Lovelo: { 400: 'Lovelo-Black.otf', 700: 'Lovelo-Black.otf', 800: 'Lovelo-Black.otf' },
  'Ms Madi': { 400: 'MsMadi-Regular.ttf' },
  Khula: { 400: 'Khula-Bold.ttf', 700: 'Khula-Bold.ttf', 800: 'Khula-ExtraBold.ttf' },
  Gabriola: { 400: 'Gabriola.ttf' },
};

export const FONT_FILE_NAMES = [...new Set(Object.values(FONT_FILES).flatMap((w) => Object.values(w)))];
export const missingFonts = () => FONT_FILE_NAMES.filter((f) => !fs.existsSync(path.join(FONT_DIR, f)));

const cache = new Map();

const FONT_PATH = /\.(otf|ttf)$/i;

/** A family name from FONT_FILES, or the path of a font file (the video's licensed fonts in the work folder). */
export function loadFont(family, weight = 400) {
  if (FONT_PATH.test(family)) {
    if (!cache.has(family)) {
      try {
        const b = fs.readFileSync(family);
        cache.set(family, opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)));
      } catch (e) {
        throw new Error(`Font file missing or unreadable: ${family} (${e.message})`);
      }
    }
    return cache.get(family);
  }
  const byWeight = FONT_FILES[family];
  if (!byWeight) throw new Error(`Unknown font family "${family}". Known: ${Object.keys(FONT_FILES).join(', ')}`);
  const file = byWeight[weight] ?? byWeight[400] ?? Object.values(byWeight)[0];
  if (!cache.has(file)) {
    try {
      const b = fs.readFileSync(path.join(FONT_DIR, file));
      cache.set(file, opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)));
    } catch (e) {
      throw new Error(`Font file missing or unreadable: skills/cirg-image-edit/assets/fonts/${file}. See assets/fonts/README.md. (${e.message})`);
    }
  }
  return cache.get(file);
}

// opentype.js's own toPathData can emit NaN for some glyphs (it drops letters
// like "r" and "t" from the picture), so write the path data ourselves. Every contour is closed: the bundled fonts
// leave theirs open, which fills the same but leaves the outline stroke without the contour's last edge (the bottom
// of "r" and "f", the right side of "d").
const num = (v) => String(Math.round(v * 100) / 100);
function pathData(commands) {
  let out = '';
  let open = false;
  for (const c of commands) {
    switch (c.type) {
      case 'M': out += `${open ? 'Z' : ''}M${num(c.x)} ${num(c.y)}`; open = true; break;
      case 'L': out += `L${num(c.x)} ${num(c.y)}`; break;
      case 'Q': out += `Q${num(c.x1)} ${num(c.y1)} ${num(c.x)} ${num(c.y)}`; break;
      case 'C': out += `C${num(c.x1)} ${num(c.y1)} ${num(c.x2)} ${num(c.y2)} ${num(c.x)} ${num(c.y)}`; break;
      default: out += 'Z'; open = false;
    }
  }
  return open ? `${out}Z` : out;
}

function layout(font, text, size, letterSpacing) {
  const scale = size / font.unitsPerEm;
  const glyphs = font.stringToGlyphs(text);
  const items = [];
  let x = 0;
  glyphs.forEach((g, i) => {
    items.push({ g, x });
    let adv = (g.advanceWidth ?? 0) * scale;
    const next = glyphs[i + 1];
    if (next) {
      let k = 0;
      try { k = font.getKerningValue(g, next) || 0; } catch { k = 0; }
      adv += k * scale + letterSpacing;
    }
    x += adv;
  });
  return { items, width: x };
}

export function measureText({ family, weight, text, size, letterSpacing = 0 }) {
  return layout(loadFont(family, weight), text, size, letterSpacing).width;
}

// Returns { d, width, size, missing } (missing: characters the font lacks). Shrinks the size so the text fits maxWidth.
export function textPath({ family, weight, text, size, x, y, anchor = 'start', letterSpacing = 0, maxWidth }) {
  const font = loadFont(family, weight);
  let s = size;
  let ls = letterSpacing;
  let l = layout(font, text, s, ls);
  if (maxWidth && l.width > maxWidth) {
    const f = maxWidth / l.width;
    s = size * f;
    ls = letterSpacing * f;
    l = layout(font, text, s, ls);
  }
  const x0 = anchor === 'middle' ? x - l.width / 2 : anchor === 'end' ? x - l.width : x;
  const missing = [...new Set([...text].filter((ch) => ch.trim() && font.charToGlyphIndex(ch) === 0))];
  const d = l.items.map(({ g, x: gx }) => pathData(g.getPath(x0 + gx, y, s).commands)).join('');
  const glyphs = l.items.map(({ g, x: gx }) => pathData(g.getPath(x0 + gx, y, s).commands)).filter(Boolean);
  return { d, glyphs, width: l.width, size: s, missing, anchorX: anchor === 'middle' ? x : anchor === 'end' ? x - l.width / 2 : x + l.width / 2 };
}
