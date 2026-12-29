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
