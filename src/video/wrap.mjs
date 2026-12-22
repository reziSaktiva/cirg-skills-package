// Line wrapping for captions, and the full video's caption style. Kept apart from captions.mjs because the plan check
// (plan.mjs) wraps a full video caption too, to refuse one that needs too many lines.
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

/** A full video caption as drawn: in capitals, wrapped into its lines. */
export const recipeLines = (text) => wrap(RECIPE_STYLE.font, text.toUpperCase(), recipeSize(), RECIPE_STYLE.maxWidth);
