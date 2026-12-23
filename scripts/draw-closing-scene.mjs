// Draws the closing scene's picture files (ADR 0037): run `node scripts/draw-closing-scene.mjs` after changing this file or
// the places in src/video/closing.mjs, and commit the PNGs. All artwork is drawn here, in the style of the team's Beef Stir
// Fry video (nothing is cut from it), with the bundled Khula font. Everything is placed in 1920x1080 frame coordinates.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { loadFont, measureText, textPath } from '../src/images/text.mjs';
import { CLOSING, CLOSING_DIR } from '../src/video/closing.mjs';

const FONT = 'Khula';

/** The font size at which `text` is `width` px wide. */
const sizeFor = (text, weight, width) => (100 * width) / measureText({ family: FONT, weight, text, size: 100 });

/** `text` with its left end at x (or centred on it), sized so that it is `width` px wide. */
function words(text, { weight = 700, width, x, y, anchor = 'start', size = sizeFor(text, weight, width) }) {
  return textPath({ family: FONT, weight, text, size, x, y, anchor }).d;
}
/** White words with a black outline: readable on light and on dark food. */
const outlined = (d) => `<path d="${d}" fill="#FFFFFF" stroke="#000000" stroke-width="12" stroke-linejoin="round" paint-order="stroke"/>`;
/** A black line or shape with a white edge, for the same reason. */
const edged = (d, { line = 0 } = {}) => `<path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="${line + 10}" stroke-linejoin="round" stroke-linecap="round"/>`
  + `<path d="${d}" fill="${line ? 'none' : '#111111'}" stroke="${line ? '#111111' : 'none'}" stroke-width="${line}" stroke-linejoin="round" stroke-linecap="round"/>`;
const circle = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

// The icons of the card, each drawn around (0, 0) in a circle of radius 27.
const thumb = '<path fill="#FFFFFF" d="M-15 -2h7v17h-7z M-6 -2L1 -13L3 -17C8 -18 10 -13 8 -8L7 -4H13C17 -4 18 0 15 2C18 4 17 8 14 9C16 11 14 14 12 14C13 17 10 16 8 16H0L-6 14Z"/>';
const play = '<path fill="#FFFFFF" d="M-8 -13L14 0L-8 13Z"/>';
const bell = '<path fill="#FFFFFF" d="M0 -15C7 -15 9 -9 9 -2C9 5 11 7 13 9H-13C-11 7 -9 5 -9 -2C-9 -9 -7 -15 0 -15Z M-4 11H4C4 16 -4 16 -4 11Z"/>'
  + '<path fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" d="M-14 -12C-17 -9 -18 -5 -18 -1 M14 -12C17 -9 18 -5 18 -1"/>';
const share = '<path fill="#FFFFFF" d="M1 -13L17 0L1 12V5C-7 4 -12 7 -16 13C-16 2 -10 -6 1 -7Z"/>';

function card() {
  const { left, top, width, height } = CLOSING.card;
  // The longest label sets the size of all four.
  const size = sizeFor('Get notified', 800, 166);
  const font = loadFont(FONT, 800);
  const cap = font.tables.os2.sCapHeight * (size / font.unitsPerEm);
  const rows = [['Like', '#3B89FB', thumb, 49], ['Subscribe', '#FB3C3E', play, 113], ['Get notified', '#FDA338', bell, 178], ['Share', '#222222', share, 244]];
  return `<rect x="${left}" y="${top}" width="${width}" height="${height}" rx="14" fill="#FFFFFF"/>` + rows.map(([text, color, icon, cy]) =>
    `<g transform="translate(${left + 46} ${top + cy})"><circle r="27" fill="${color}"/>${icon}</g>`
    + `<path fill="#3D3D3D" d="${words(text, { weight: 800, size, x: left + 88, y: top + cy + cap / 2 })}"/>`).join('');
}

function social() {
  // Instagram: a rounded square, a lens and a dot. Facebook: the "f".
  const insta = `M44 687H72C84 687 89 692 89 704V732C89 744 84 749 72 749H44C32 749 27 744 27 732V704C27 692 32 687 44 687Z ${circle(58, 718, 15)}`;
  const facebook = 'M51 864V830H40V817H51V810C51 797 59 792 68 792C72 792 75 793 77 793V805H71C66 805 64 808 64 812V817H76L74 830H64V864Z';
  return edged(insta, { line: 8 }) + edged(circle(76, 701, 4.5)) + edged(facebook)
    + outlined(words('@cookitrealgood', { width: 452, x: 108, y: 733 }))
    + outlined(words('facebook.com/cookitrealgood', { width: 812, x: 114, y: 845 }));
}

function website() {
  return outlined(words('For more recipes, visit:', { width: 608, x: 960, y: 509, anchor: 'middle' }))
    + outlined(words('COOKITREALGOOD.COM', { width: 936, x: 960, y: 599, anchor: 'middle' }));
}

fs.mkdirSync(CLOSING_DIR, { recursive: true });
for (const [name, draw] of Object.entries({ card, social, website })) {
  const { file, left, top, width, height } = CLOSING[name];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}">${draw()}</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(path.join(CLOSING_DIR, file));
  console.log(path.join(CLOSING_DIR, file));
}
