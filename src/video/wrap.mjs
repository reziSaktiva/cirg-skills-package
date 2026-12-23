// Line wrapping for captions, and the full video's caption and title styles. Kept apart from captions.mjs because the plan
// check (plan.mjs) wraps a full video's captions and title too, to refuse one that needs too many lines.
import path from 'node:path';
import { loadFont, measureText } from '../images/text.mjs';
import { ASSET_FONTS } from './fonts.mjs';

/** Greedy line wrap at maxWidth; explicit \n in the text always breaks. */
export function wrap(font, text, size, maxWidth, letterSpacing = 0) {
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

// Measured on the team's full video examples (1920x1080, ADR 0031): white capitals top-left with a soft shadow down and
// to the right. The first line's caps start at (x, top) and are capHeight px tall; lines are lineHeight apart.
export const RECIPE_STYLE = {
  font: { family: path.join(ASSET_FONTS, 'GoogleSansFlex-ExtraBold.ttf'), weight: 800 },
  x: 110, top: 84, capHeight: 47, lineHeight: 94, maxWidth: 1500, maxLines: 3,
  color: '#FFFFFF', shadow: { dx: 4, dy: 4, blur: 4, opacity: 0.7 },
  fadeIn: 0.4, fadeOut: 0.2,
};

/** The font size that makes the capitals capHeight px tall. */
export function recipeSize() {
  const font = loadFont(RECIPE_STYLE.font.family, RECIPE_STYLE.font.weight);
  return (RECIPE_STYLE.capHeight * font.unitsPerEm) / (font.tables.os2?.sCapHeight || font.charToGlyph('H').getBoundingBox().y2);
}

// A number stays on the line of its unit ("15 G", "(ABOUT 2 TABLESPOONS)", "10-12 MINUTES").
const UNIT = /^\(?(G|KG|MG|ML|L|OZ|LBS?|CM|MM|INCH(ES)?|TBSP|TSP|TABLESPOONS?|TEASPOONS?|CUPS?|SECONDS?|MINS?|MINUTES?|HRS?|HOURS?|DEGREES?|°[CF])\b/;
const NUMBER = /[\d½¼¾⅓⅔⅛]$/;
// A line should not end on a word that belongs to what follows.
const LEANS_ON_NEXT = /^\(?(A|AN|THE|ON|OF|TO|IN|AT|AND|OR|FOR|WITH|ABOUT)$/;

/**
 * One paragraph in as few lines as a greedy wrap needs, with the breaks chosen so the lines are even, a number keeps its
 * unit and no line ends on a leaning word when another break avoids it.
 */
function balance(width, text, maxWidth) {
  const groups = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (groups.length && NUMBER.test(groups.at(-1)) && UNIT.test(word)) groups.push(`${groups.pop()} ${word}`);
    else groups.push(word);
  }
  let count = 0;
  for (let i = 0; i < groups.length; count++) {
    let j = i + 1;
    while (j < groups.length && width(groups.slice(i, j + 1).join(' ')) <= maxWidth) j++;
    i = j;
  }
  const memo = new Map();
  const best = (i, left) => {
    const key = `${i}:${left}`;
    if (memo.has(key)) return memo.get(key);
    let found = i === groups.length && left === 0 ? { cost: 0, lines: [] } : null;
    for (let j = i + 1; left > 0 && j <= groups.length; j++) {
      const line = groups.slice(i, j).join(' ');
      const w = width(line);
      if (w > maxWidth && j > i + 1) break;
      const rest = best(j, left - 1);
      if (!rest) continue;
      const leans = j < groups.length && LEANS_ON_NEXT.test(groups[j - 1].split(' ').at(-1));
      const cost = rest.cost + Math.max(0, maxWidth - w) ** 2 + (leans ? maxWidth ** 2 : 0);
      if (!found || cost < found.cost) found = { cost, lines: [line, ...rest.lines] };
    }
    memo.set(key, found);
    return found;
  };
  return count ? best(0, count).lines : [''];
}

/** A full video caption as drawn: in capitals, wrapped into its lines. */
export const recipeLines = (text) => text.toUpperCase().split('\n').flatMap((para) => balance(recipeWidth, para, RECIPE_STYLE.maxWidth));
/** How wide one line of a full video caption is drawn, in px. */
export const recipeWidth = (line) => measureText({ ...RECIPE_STYLE.font, text: line, size: recipeSize() });

// The title box of the full video's opening scene (ADR 0037), measured on the team's Beef Stir Fry video (1920x1080):
// black Oswald capitals on a pale pink box in the centre of the frame, 220px high for one line and `lineHeight` more for a
// second. Weight and cap height are the ones that lay over the model's lettering. `baseline` is from the top of the box.
export const TITLE_STYLE = {
  font: path.join(ASSET_FONTS, 'Oswald-Variable.ttf'), weight: 560,
  capHeight: 78, lineHeight: 112, maxWidth: 1400, maxLines: 2,
  height: 220, padding: 65, baseline: 153,
  color: '#000000', background: '#FDDFF8',
  start: 0.25,
};

/**
 * One line of the title as drawn: the SVG path with its left end at (0, 0) on the baseline, its width and the characters
 * the font lacks. The font is variable, so each letter is taken at TITLE_STYLE.weight. Letters are placed one by one:
 * opentype.js cannot apply Oswald's substitution tables.
 */
export function titleLine(text) {
  const font = loadFont(TITLE_STYLE.font);
  const scale = TITLE_STYLE.capHeight / font.tables.os2.sCapHeight;
  const chars = [...text.normalize('NFC')];
  const glyphs = chars.map((c) => font.charToGlyph(c));
  const missing = chars.filter((c) => c.trim() && font.charToGlyphIndex(c) === 0);
  let x = 0;
  let d = '';
  glyphs.forEach((glyph, i) => {
    const g = font.variation.getTransform(glyph, { wght: TITLE_STYLE.weight });
    const point = (px, py) => `${(x + px * scale).toFixed(2)} ${(-py * scale).toFixed(2)}`;
    for (const c of g.path.commands) {
      if (c.type === 'M' || c.type === 'L') d += `${c.type}${point(c.x, c.y)}`;
      else if (c.type === 'Q') d += `Q${point(c.x1, c.y1)} ${point(c.x, c.y)}`;
      else if (c.type === 'C') d += `C${point(c.x1, c.y1)} ${point(c.x2, c.y2)} ${point(c.x, c.y)}`;
      else d += 'Z';
    }
    const next = glyphs[i + 1];
    x += (g.advanceWidth + (next ? font.getKerningValue(glyph, next) || 0 : 0)) * scale;
  });
  return { d, width: x, missing };
}

/** The title as drawn: in capitals, wrapped into its lines. */
export const titleLines = (title) => title.toUpperCase().split('\n').flatMap((para) => balance((line) => titleLine(line).width, para, TITLE_STYLE.maxWidth));
/** The characters of the title the title font has no glyph for, each once. */
export const titleMissing = (title) => [...new Set(titleLines(title).flatMap((line) => titleLine(line).missing))];
