import sharp from 'sharp';
import { ROLES } from './roles.mjs';
import { fillPattern, readPattern } from './pattern.mjs';
import { measureText, textPath } from './text.mjs';
import { sizeWarnings, brightTextWarnings } from './checks.mjs';

// Near-lossless: the output should look like the raw photo. Full colour detail (4:4:4)
// keeps coloured edges, such as herbs on a plate, as sharp as the original.
export const JPEG_QUALITY = 95;

// Make the crop match the output's shape and fit inside the photo, so a rough
// crop from the plan never stretches or leaves the image.
export function fitCrop(crop, aspect, imgW, imgH) {
  let { left, top, width, height } = crop;
  const cx = left + width / 2;
  const cy = top + height / 2;
  if (width / height > aspect) height = width / aspect;
  else width = height * aspect;
  const k = Math.min(1, imgW / width, imgH / height);
  width *= k;
  height *= k;
  left = Math.min(Math.max(0, cx - width / 2), imgW - width);
  top = Math.min(Math.max(0, cy - height / 2), imgH - height);
  left = Math.round(left);
  top = Math.round(top);
  // Rounding left and width separately can push the sum one pixel past the edge.
  return { left, top, width: Math.min(Math.round(width), imgW - left), height: Math.min(Math.round(height), imgH - top) };
}

// Pixel size as the photo looks upright: EXIF orientation 5-8 swaps width and height.
export function uprightSize(meta) {
  return meta.orientation >= 5 ? { width: meta.height, height: meta.width } : { width: meta.width, height: meta.height };
}

export function resolveCrop(spec, imgW, imgH, aspect) {
  if (spec.crop) return fitCrop(spec.crop, aspect, imgW, imgH);
  const f = spec.focus ?? { x: 0.5, y: 0.5 };
  const w = Math.min(imgW, imgH * aspect);
  const h = w / aspect;
  return fitCrop({ left: f.x * imgW - w / 2, top: f.y * imgH - h / 2, width: w, height: h }, aspect, imgW, imgH);
}

const svgPng = (svg) => sharp(Buffer.from(svg)).png().toBuffer();

async function labelBuffer(text) {
  const base = readPattern('ingredient-label');
  const textW = measureText({ family: 'Gabriola', weight: 400, text, size: 48 });
  const width = Math.max(286, Math.ceil(textW + 70));
  const sized = base
    .replace(/width="286" height="83" viewBox="0 0 286 83"/, `width="${width}" height="83" viewBox="0 0 ${width} 83"`)
    .replace('<rect width="286"', `<rect width="${width}"`)
    .replace('x="143"', `x="${width / 2}"`);
  const { svg } = fillPattern(sized, { ingredient: text });
  return { buf: await svgPng(svg), width, height: 83 };
}

/** Renders one role to a JPEG buffer. Returns { buffer, crop, fitted }. */
export async function renderRole(roleName, spec, recipe, sourceFile) {
  const role = ROLES[roleName];
  const size = uprightSize(await sharp(sourceFile).metadata());
  const damaged = await sharp(sourceFile, { failOn: 'warning' }).resize(16, 16, { fit: 'inside' }).raw().toBuffer().then(() => false, () => true);
  const crop = resolveCrop(spec, size.width, size.height, role.width / role.height);
  let img = sharp(sourceFile, { failOn: 'none' }).rotate().extract(crop).resize(role.width, role.height, { fit: 'cover' });
  const layers = [];
  let fitted = {};
  let missing = [];
  let boxes = {};
  let patternSvg = null;
  if (role.pattern) {
    const { svg, fitted: f, missing: m, boxes: b } = fillPattern(readPattern(role.pattern), role.text(recipe));
    fitted = f;
    missing = m;
    boxes = b;
    patternSvg = readPattern(role.pattern);
    const box = role.box;
    layers.push({
      input: await svgPng(svg),
      left: box ? Math.round((role.width - box.width) / 2) : 0,
      top: box ? Math.round((role.height - box.height) / 2) : 0,
    });
  }
  if (role.labels) {
    if (!spec.labels?.length) throw new Error('ingredient needs "labels": [{ "text", "x", "y" }] (label centres in the 1922x1281 output).');
    for (const l of spec.labels) {
      const { buf, width, height } = await labelBuffer(l.text);
      layers.push({
        input: buf,
        left: Math.round(Math.min(Math.max(0, l.x - width / 2), role.width - width)),
        top: Math.round(Math.min(Math.max(0, l.y - height / 2), role.height - height)),
      });
    }
  }
  const warnings = sizeWarnings(roleName, role, crop, fitted, role.pattern);
  if (damaged) warnings.push({ code: 'damaged-photo', message: `${roleName}: the photo file is damaged or cut short, so part of the image may be missing or grey. Use another photo or export it again.` });
  if (missing.length) warnings.push({ code: 'missing-glyph', message: `${roleName}: the font has no glyph for: ${missing.join(' ')}. Those characters are drawn as empty boxes.` });
  if (layers.length) {
    const photo = await img.png().toBuffer();
    // White text on a bright patch: look at the picture with the gradients but without the text.
    if (patternSvg && !role.box) {
      const noText = fillPattern(patternSvg, Object.fromEntries([...patternSvg.matchAll(/<text\b[^>]*\bid="([^"]+)"/g)].map((m) => [m[1], ''])));
      const base = await sharp(photo).composite([{ input: await svgPng(noText.svg), left: 0, top: 0 }]).png().toBuffer();
      warnings.push(...await brightTextWarnings(roleName, base, boxes));
    }
    img = sharp(photo).composite(layers);
  }
  return { buffer: await img.jpeg({ quality: JPEG_QUALITY, chromaSubsampling: '4:4:4', mozjpeg: true }).toBuffer(), crop, fitted, missing, warnings };
}

/** Grid of every output with its role name, so the whole set can be checked at once. */
export async function contactSheet(files, outFile) {
  const cellW = 300;
  const cellH = 420;
  const cols = 4;
  const rows = Math.ceil(files.length / cols);
  const layers = [];
  const labels = [];
  for (let i = 0; i < files.length; i++) {
    const x = (i % cols) * (cellW + 20) + 20;
    const y = Math.floor(i / cols) * (cellH + 60) + 20;
    const thumb = await sharp(files[i].file, { failOn: 'none' }).resize(cellW, cellH, { fit: 'inside' }).png().toBuffer();
    const m = await sharp(thumb).metadata();
    layers.push({ input: thumb, left: x + Math.round((cellW - m.width) / 2), top: y });
    labels.push(`<path d="${textPath({ family: 'Khula', weight: 700, text: files[i].role, size: 22, x, y: y + cellH + 30 }).d}" fill="#333"/>`);
  }
  const W = cols * (cellW + 20) + 20;
  const H = rows * (cellH + 60) + 20;
  layers.push({ input: Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${labels.join('')}</svg>`), left: 0, top: 0 });
  await sharp({ create: { width: W, height: H, channels: 3, background: '#f4f1ec' } })
    .composite(layers)
    .jpeg({ quality: 85 })
    .toFile(outFile);
}
