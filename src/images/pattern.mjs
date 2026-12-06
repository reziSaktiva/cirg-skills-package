// Fills a pattern SVG: replaces each <text id="..."> placeholder with outlined
// paths for the real text. Everything else (gradients, lines, logo) is kept.
import fs from 'node:fs';
import path from 'node:path';
import { SKILL_DIR, textPath } from './text.mjs';

export function readPattern(name) {
  return fs.readFileSync(path.join(SKILL_DIR, 'assets', 'patterns', `${name}.svg`), 'utf8');
}

function attrs(s) {
  const out = {};
  for (const m of s.matchAll(/([\w:-]+)="([^"]*)"/g)) out[m[1]] = m[2];
  return out;
}

// The category line sits between two 3px rules. The rules run from the page
// margin to just short of the text, so they stretch or shrink with the words.
const RULE_GAP = 33;
const RULE_MIN = 40;

function rules(svg) {
  const found = [...svg.matchAll(/<rect\b([^>]*)\/>/g)].map((m) => ({ raw: m[0], ...attrs(m[1]) })).filter((a) => a.height === '3');
  if (found.length !== 2) return null;
  const [left, right] = found.sort((p, q) => Number(p.x) - Number(q.x));
  return { left, right, outerLeft: Number(left.x), outerRight: Number(right.x) + Number(right.width) };
}

/**
 * values: { [id]: string | { text, y?, maxWidth? } }. An empty text removes the element.
 * Returns { svg, fitted: { [id]: finalFontSize } }.
 */
export function fillPattern(svg, values) {
  const r = rules(svg);
  const fitted = {};
  const boxes = {};
  let catExtent = null;
  const missing = new Set();
  const out = svg.replace(/<text\b([^>]*)>([^<]*)<\/text>/g, (_, rawAttrs, body) => {
    const a = attrs(rawAttrs);
    const v = values[a.id] ?? body;
    const o = typeof v === 'string' ? { text: v } : v;
    if (!o.text) return '';
    const maxWidth = o.maxWidth ?? (a.id === 'category-recipe' && r ? r.outerRight - r.outerLeft - 2 * (RULE_GAP + RULE_MIN) : undefined);
    const size = Number(a['font-size']);
    const p = textPath({
      family: a['font-family'].replace(/['"]/g, ''),
      weight: Number(a['font-weight'] ?? 400),
      text: o.text,
      size,
      x: Number(a.x),
      y: o.y ?? Number(a.y),
      anchor: a['text-anchor'] ?? 'start',
      letterSpacing: Number(a['letter-spacing'] ?? 0),
      maxWidth,
    });
    p.missing.forEach((ch) => missing.add(ch));
    fitted[a.id] = Math.round(p.size * 10) / 10;
    boxes[a.id] = { x: p.anchorX, y: o.y ?? Number(a.y), size: p.size, width: p.width };
    if (a.id === 'category-recipe') catExtent = { left: Number(a.x) - p.width / 2, right: Number(a.x) + p.width / 2 };
    return `<path id="${a.id}" d="${p.d}" fill="${a.fill ?? 'white'}"/>`;
  });
  if (!r || !catExtent) return { svg: out, fitted, boxes, missing: [...missing] };
  const leftW = Math.round(catExtent.left - RULE_GAP - r.outerLeft);
  const rightX = Math.round(catExtent.right + RULE_GAP);
  const svg2 = out
    .replace(r.left.raw, r.left.raw.replace(/width="[^"]*"/, `width="${leftW}"`))
    .replace(r.right.raw, r.right.raw.replace(/x="[^"]*"/, `x="${rightX}"`).replace(/width="[^"]*"/, `width="${r.outerRight - rightX}"`));
  return { svg: svg2, fitted, boxes, missing: [...missing] };
}

// Split a title into two balanced lines (by words). One word stays on one line.
export function splitTitle(title) {
  const words = title.trim().split(/\s+/);
  if (words.length < 2) return [words[0] ?? '', ''];
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const diff = Math.abs(a.length - b.length);
    if (!best || diff < best.diff) best = { diff, lines: [a, b] };
  }
  return best.lines;
}
