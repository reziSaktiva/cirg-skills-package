// The title box of the full video's opening scene (ADR 0037): the recipe name in capitals on a pale pink box in the centre
// of the frame, as wide as its longest line. TITLE_STYLE and the lines are in wrap.mjs, shared with the plan check.
import sharp from 'sharp';
import { TITLE_STYLE, titleLine, titleLines } from './wrap.mjs';

/** The title box as a PNG, and where it goes in `frame`: { png, left, top }. */
export async function renderTitle(title, frame) {
  const s = TITLE_STYLE;
  const lines = titleLines(title.trim()).map(titleLine);
  const width = Math.round(Math.max(...lines.map((l) => l.width))) + 2 * s.padding;
  const height = s.height + (lines.length - 1) * s.lineHeight;
  const text = lines.map((l, i) => `<path transform="translate(${((width - l.width) / 2).toFixed(2)} ${s.baseline + i * s.lineHeight})" d="${l.d}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${s.background}"/><g fill="${s.color}">${text}</g></svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return { png, left: Math.round((frame.width - width) / 2), top: Math.round((frame.height - height) / 2) };
}
