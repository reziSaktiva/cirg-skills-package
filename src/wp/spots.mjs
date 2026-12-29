// The photo spots in a recipe post's stored content: the marked paragraphs the recipe draft skill writes
// (cirg-create-recipe-draft/references/block-markup.md). A spot the editor filled with their own photo is gone.
import { decode } from '../references/fetch.mjs';

const PARAGRAPH = /<!-- wp:paragraph\b[\s\S]*?<!-- \/wp:paragraph -->/g;
const H2 = /<h2\b[^>]*>([\s\S]*?)<\/h2>/g;
const PHOTO_SPOT = /^\[IMAGE:\s*([\s\S]*?)\.?\s*ALT:\s*([\s\S]*?)\.?\s*(?:SIZE:\s*(\w+)\s*)?\]$/;
const text = (html) => decode(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

// -> the H2 above a place in the content, '' at the top of the article.
function headingAbove(content) {
  const headings = [...content.matchAll(H2)].map((m) => ({ at: m.index, text: text(m[1]) }));
  return (at) => headings.filter((h) => h.at < at).pop()?.text ?? '';
}

/** -> [{ what, alt, size, heading, start, end }] in order; `heading` is the H2 above the spot, '' at the top of the article. */
export function findSpots(content) {
  const heading = headingAbove(content);
  return [...content.matchAll(PARAGRAPH)].flatMap((m) => {
    const found = PHOTO_SPOT.exec(text(m[0].replace(/<!--[\s\S]*?-->/g, '')));
    if (!found) return [];
    const [, what, alt, size = 'full'] = found;
    return [{ what, alt, size, heading: heading(m.index), start: m.index, end: m.index + m[0].length }];
  });
}

const IMAGE_BLOCK = /<!-- wp:image [\s\S]*?<!-- \/wp:image -->/g;

/**
 * Every place for a photo in the article, filled or not, in order: [{ start, heading }]. A place is a photo spot, or a run of
 * image blocks with no other text between them (one filled spot).
 */
export function photoPlaces(content) {
  const heading = headingAbove(content);
  const runs = [];
  for (const m of content.matchAll(IMAGE_BLOCK)) {
    const run = runs.at(-1);
    if (run && !content.slice(run.end, m.index).trim()) run.end = m.index + m[0].length;
    else runs.push({ start: m.index, end: m.index + m[0].length });
  }
  return [...findSpots(content), ...runs].sort((a, b) => a.start - b.start).map((p) => ({ start: p.start, heading: heading(p.start) }));
}

/** -> { html, start, end } of the image block that shows Media library item `mediaId`, or null when the post has none. */
export function findImageBlock(content, mediaId) {
  const ours = new RegExp(`\\bwp-image-${mediaId}(?!\\d)`);
  const m = [...content.matchAll(IMAGE_BLOCK)].find((b) => ours.test(b[0]));
  return m ? { html: m[0], start: m.index, end: m.index + m[0].length } : null;
}

/** The same content with that block showing another item; its alt text, size, caption and classes stay. */
export function swapImage(content, { html, start, end }, from, to) {
  const url = /\bsize-large\b/.test(html) ? to.large ?? to.url : to.url;
  const old = /<img\b[^>]*?\ssrc="([^"]*)"/.exec(html)?.[1];
  const block = html
    .replace(new RegExp(`("id":|\\bwp-image-)${from}(?!\\d)`, 'g'), `$1${to.mediaId}`)
    .replace(/(<img\b[^>]*?\ssrc=")[^"]*"/, `$1${url}"`)
    .replaceAll(`href="${old}"`, `href="${url}"`);
  return content.slice(0, start) + block + content.slice(end);
}
