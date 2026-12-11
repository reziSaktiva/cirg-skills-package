// Quality checks that run on every render, so any client gets the same warnings.
// Each warning is { code, message } in plain English for an editor.
import sharp from 'sharp';
import { readPattern } from './pattern.mjs';

const SHRINK_LIMIT = 0.7;   // text drawn below 70% of its design size looks cramped
const BRIGHT_LIMIT = 0.72;  // white text on a patch brighter than this is hard to read
const SMALL_LIMIT = 0.75;   // crop narrower than 75% of the output gets upscaled and soft

const SHRINKABLE = ['recipe-title-1', 'recipe-title-2', 'recipe-title', 'category-recipe'];

export const luminance = ({ r, g, b }) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

export function designSize(patternSvg, id) {
  const m = patternSvg.match(new RegExp(`<text\\b[^>]*\\bid="${id}"[^>]*>`));
  const s = m && m[0].match(/font-size="([\d.]+)"/);
  return s ? Number(s[1]) : null;
}

/** Warns when the photo is small, or text had to shrink a lot to fit. */
export function sizeWarnings(roleName, role, crop, fitted, patternName) {
  const out = [];
  if (crop.width < role.width * SMALL_LIMIT || crop.height < role.height * SMALL_LIMIT) {
    out.push({ code: 'small-photo', message: `${roleName}: the cropped area is smaller than the image (${crop.width}x${crop.height} for ${role.width}x${role.height}), so it was enlarged a lot and may look soft. A larger photo or a wider crop would help.` });
  }
  if (patternName) {
    const svg = readPattern(patternName);
    for (const id of SHRINKABLE) {
      const base = designSize(svg, id);
      if (base && fitted[id] && fitted[id] < base * SHRINK_LIMIT) {
        out.push({ code: 'text-shrunk', message: `${roleName}: the ${id.startsWith('recipe') ? 'title' : 'category line'} is long and was shrunk to ${Math.round((fitted[id] / base) * 100)}% to fit. Consider a shorter ${id.startsWith('recipe') ? 'title' : 'category'}.` });
      }
    }
  }
  return out;
}

/** Warns when white text sits on a bright part of the picture. `base` is the picture with gradients but no text. */
export async function brightTextWarnings(roleName, base, boxes) {
  const out = [];
  const meta = await sharp(base).metadata();
  for (const [id, b] of Object.entries(boxes)) {
    const left = Math.max(0, Math.floor(b.x - b.width / 2));
    const top = Math.max(0, Math.floor(b.y - b.size * 0.8));
    const width = Math.min(meta.width - left, Math.ceil(b.width));
    const height = Math.min(meta.height - top, Math.ceil(b.size));
    if (width < 4 || height < 4) continue;
    const { channels } = await sharp(base).extract({ left, top, width, height }).stats();
    const lum = luminance({ r: channels[0].mean, g: channels[1].mean, b: channels[2].mean });
    if (lum > BRIGHT_LIMIT) {
      const message = `${roleName}: the ${id.startsWith('recipe') ? 'title' : id === 'website' ? 'website' : 'category line'} sits on a bright area and may be hard to read. Crop so that part of the photo is darker or blurred.`;
      if (!out.some((w) => w.message === message)) out.push({ code: 'text-on-bright', message });
    }
  }
  return out;
}
