// Step photos (ADR 0038): the editor's own photos in the `steps` subfolder of the recipe's footage folder. They are not an
// output role: the preview resizes each to the site's wide size, without text, and the placement plan names them by file.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

import { FOOTAGE, projectPath, slugify, unix } from '../paths.mjs';
import { STEPS_FOLDER, listImages } from './plan.mjs';
import { JPEG_QUALITY, uprightSize } from './render.mjs';

const WIDTH = 1920;
const HEIGHT = 1080;
const SMALL_LIMIT = 0.75; // as for the branded images: much smaller than the output looks soft
const HOW_TO = /how to(?!\s+(?:serve|store|freeze|reheat))|method|instructions|directions/i; // the method, not "HOW TO SERVE"

export const stepPhotoName = (photo) => `Step photo ${photo}`;

/** Of the photo spots or places, those that are steps of the method, in order. */
export const stepSpots = (spots) => spots.filter((s) => HOW_TO.test(s.heading));

/**
 * The name a spot's step photos are uploaded under, from its real position among the article's photo places (filled or not):
 * "step-2" for the second step, "photo-5" for a spot that is no step, so it never takes a step's name.
 */
export function spotName(places, spot) {
  const step = stepSpots(places).findIndex((p) => p.start === spot.start);
  return step === -1 ? `photo-${places.findIndex((p) => p.start === spot.start) + 1}` : `step-${step + 1}`;
}

// The footage folder the images were made from, else the one named after the recipe.
function stepsFolder(cwd, recipe) {
  let footage = null;
  try { footage = JSON.parse(fs.readFileSync(path.join(cwd, projectPath(recipe, 'images', 'crop-plan.json')), 'utf8')).sourceDir; } catch { /* no images made from a folder */ }
  const root = path.join(cwd, FOOTAGE);
  if (!footage) {
    const name = fs.existsSync(root) ? fs.readdirSync(root).find((f) => slugify(f) === recipe) : null;
    footage = path.join(FOOTAGE, name ?? recipe);
  }
  return path.join(footage, STEPS_FOLDER);
}

const readable = (file, failOn) => sharp(file, { failOn }).resize(16, 16).raw().toBuffer().then(() => true, () => false);

/**
 * Makes a 1920x1080 copy of each step photo in projects/<recipe>/draft/steps/.
 * -> { folder, photos: Map of file name to the copy's full path, warnings }, photos in filename order.
 */
export async function prepareSteps(cwd, recipe) {
  const folder = stepsFolder(cwd, recipe);
  const dir = path.resolve(cwd, folder);
  const out = path.join(cwd, projectPath(recipe, 'draft', 'steps'));
  const photos = new Map();
  const warnings = [];
  for (const name of listImages(dir).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
    const source = path.join(dir, name);
    if (!(await readable(source, 'none'))) {
      warnings.push(`The step photo ${name} is damaged and cannot be read, so it is left out.`);
      continue;
    }
    if (!(await readable(source, 'warning'))) warnings.push(`The step photo ${name} is damaged, so part of it may be missing or grey.`);
    const { width, height } = uprightSize(await sharp(source).metadata());
    const scale = Math.max(WIDTH / width, HEIGHT / height);
    if (scale > 1 / SMALL_LIMIT) warnings.push(`The step photo ${name} is small (${width}x${height}), so it may look soft.`);
    const file = path.join(out, `${name.replace(/\./g, '-')}.jpg`);
    fs.mkdirSync(out, { recursive: true });
    await sharp(source, { failOn: 'none' }).rotate().resize(WIDTH, HEIGHT, { fit: 'cover' }).jpeg({ quality: JPEG_QUALITY, mozjpeg: true }).toFile(file);
    photos.set(name, file);
  }
  return { folder: unix(folder), photos, warnings };
}
