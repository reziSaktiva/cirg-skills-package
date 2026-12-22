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

// A number stays on the line of its unit ("15 G", "(ABOUT 2 TABLESPOONS)", "10-12 MINUTES").
const UNIT = /^\(?(G|KG|MG|ML|L|OZ|LBS?|CM|MM|INCH(ES)?|TBSP|TSP|TABLESPOONS?|TEASPOONS?|CUPS?|SECONDS?|MINS?|MINUTES?|HRS?|HOURS?|DEGREES?|°[CF])\b/;
const NUMBER = /[\d½¼¾⅓⅔⅛]$/;
// A line should not end on a word that belongs to what follows.
const LEANS_ON_NEXT = /^\(?(A|AN|THE|ON|OF|TO|IN|AT|AND|OR|FOR|WITH|ABOUT)$/;

/**
 * One paragraph in as few lines as a greedy wrap needs, with the breaks chosen so the lines are even, a number keeps its
 * unit and no line ends on a leaning word when another break avoids it.
 */
function balance(font, text, size, maxWidth) {
  const groups = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (groups.length && NUMBER.test(groups.at(-1)) && UNIT.test(word)) groups.push(`${groups.pop()} ${word}`);
    else groups.push(word);
  }
  const width = (line) => measureText({ ...font, text: line, size });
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
export const recipeLines = (text) => text.toUpperCase().split('\n').flatMap((para) => balance(RECIPE_STYLE.font, para, recipeSize(), RECIPE_STYLE.maxWidth));
