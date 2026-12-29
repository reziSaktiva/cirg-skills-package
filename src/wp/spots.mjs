// The photo spots in a recipe post's stored content: the placeholder paragraphs the recipe draft skill writes
// (cirg-create-recipe-draft/references/block-markup.md). A spot the editor filled with their own photo is gone.
import { decode } from '../references/fetch.mjs';

const PARAGRAPH = /<!-- wp:paragraph\b[\s\S]*?<!-- \/wp:paragraph -->/g;
const H2 = /<h2\b[^>]*>([\s\S]*?)<\/h2>/g;
const PLACEHOLDER = /^\[IMAGE:\s*([\s\S]*?)\.?\s*ALT:\s*([\s\S]*?)\.?\s*(?:SIZE:\s*(\w+)\s*)?\]$/;
const text = (html) => decode(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

/** -> [{ what, alt, size, heading, start, end }] in order; `heading` is the H2 above the spot, '' at the top of the article. */
export function findSpots(content) {
  const headings = [...content.matchAll(H2)].map((m) => ({ at: m.index, text: text(m[1]) }));
  return [...content.matchAll(PARAGRAPH)].flatMap((m) => {
    const found = PLACEHOLDER.exec(text(m[0].replace(/<!--[\s\S]*?-->/g, '')));
    if (!found) return [];
    const [, what, alt, size = 'full'] = found;
    return [{ what, alt, size, heading: headings.filter((h) => h.at < m.index).pop()?.text ?? '', start: m.index, end: m.index + m[0].length }];
  });
}

const IMAGE_BLOCK = /<!-- wp:image [\s\S]*?<!-- \/wp:image -->/g;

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
