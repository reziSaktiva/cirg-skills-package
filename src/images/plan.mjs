import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ROLES, ROLE_NAMES } from './roles.mjs';
import { uprightSize } from './render.mjs';
import { draftFile, slugify, unix } from '../paths.mjs';

const IMAGE_EXT = /\.(jpe?g|png|webp|heic|tiff?)$/i;
const SKIP_CATEGORIES = new Set(['recipes', 'uncategorized']);

export const listImages = (dir) =>
  fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => IMAGE_EXT.test(f)).sort() : [];

/** The recipe's subfolder for step photos (ADR 0038). They are not recipe photos. */
export const STEPS_FOLDER = 'steps';
const photoFolders = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .filter((e) => e.isDirectory() && e.name.toLowerCase() !== STEPS_FOLDER && listImages(path.join(dir, e.name)).length)
  .map((e) => e.name)
  .sort();

/** One recipe if the folder holds photos; otherwise one per subfolder that does. */
export function findRecipeFolders(dir) {
  if (listImages(dir).length) return [dir];
  return photoFolders(dir).map((name) => path.join(dir, name));
}

export { slugify };

// Recipe facts come from the draft when there is one, so nobody types them twice.
export function recipeFromDraft(cwd, slug) {
  const rel = unix(draftFile(slug));
  if (!fs.existsSync(path.join(cwd, rel))) return null;
  const file = path.join(cwd, rel);
  const d = JSON.parse(fs.readFileSync(file, 'utf8'));
  const cats = (d.categories ?? []).filter((c) => !SKIP_CATEGORIES.has(String(c).toLowerCase()));
  const groups = d.recipe?.ingredients ?? [];
  const names = groups.flatMap((g) => (g.items ? g.items.map((i) => i.name) : [g.name ?? g]));
  return { title: d.title, category: cats[cats.length - 1] ?? null, ingredients: names, draft: rel };
}

export async function buildPlan(folder, cwd, slug = slugify(path.basename(folder))) {
  const files = listImages(folder);
  const sources = [];
  for (const f of files) {
    const m = await sharp(path.join(folder, f)).metadata();
    sources.push({ file: f, ...uprightSize(m) });
  }
  const facts = recipeFromDraft(cwd, slug);
  const outputs = {};
  for (const r of ROLE_NAMES) {
    outputs[r] = { photo: ROLES[r].photo, source: null, crop: null, ...(ROLES[r].labels ? { labels: [] } : {}) };
  }
  return {
    recipe: slug,
    sourceDir: path.relative(cwd, folder) || '.',
    title: facts?.title ?? null,
    category: facts?.category ?? null,
    seconds: 30,
    ingredients: facts?.ingredients ?? [],
    fromDraft: facts?.draft ?? null,
    sources,
    outputs,
  };
}

// title and category are only needed when a selected role draws text.
export function validatePlan(plan, only = null) {
  const problems = [];
  const needsText = Object.entries(plan.outputs ?? {}).some(([r, s]) => s?.source && ROLES[r]?.text && (!only || only.includes(r)));
  if (needsText && !plan.title) problems.push('title is missing');
  if (needsText && !plan.category) problems.push('category is missing');
  for (const [role, spec] of Object.entries(plan.outputs ?? {})) {
    if (!ROLES[role]) problems.push(`unknown output role "${role}". Known: ${ROLE_NAMES.join(', ')}`);
    else if (spec.source && !(plan.sources ?? []).some((s) => s.file === spec.source)) {
      problems.push(`${role}: source "${spec.source}" is not in sources`);
    }
  }
  return problems;
}

/** Subfolders with photos that are ignored because the folder also holds photos itself. */
export function strayFolders(dir) {
  if (!listImages(dir).length) return [];
  return photoFolders(dir);
}

/**
 * What the skill must ask the editor before it can go on. Each item is one
 * question: { need, recipe?, ... }. An empty list means nothing to ask.
 */
export function needsInput(plans, stray = []) {
  const out = [];
  if (stray.length) out.push({ need: 'mixed-folder', subfolders: stray });
  for (const p of plans) {
    if (!p.title) out.push({ need: 'title', recipe: p.recipe });
    if (!p.category) out.push({ need: 'category', recipe: p.recipe });
    if (!p.ingredients?.length) out.push({ need: 'ingredients', recipe: p.recipe, optional: true });
  }
  return out;
}
