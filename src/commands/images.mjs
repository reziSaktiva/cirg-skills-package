import fs from 'node:fs';
import path from 'node:path';
import { buildPlan, findRecipeFolders, needsInput, slugify, strayFolders, validatePlan } from '../images/plan.mjs';
import { ROLE_NAMES } from '../images/roles.mjs';
import { contactSheet, renderRole } from '../images/render.mjs';

const OUT_ROOT = path.join('results', 'images');
const PLAN_FILE = 'crop-plan.json';

async function plan({ args, flags, cwd }) {
  if (!args[0]) throw new Error('Usage: cirg images plan <photo-folder>   (one recipe, or a folder of recipe folders)');
  const dir = path.resolve(cwd, args[0]);
  if (!fs.existsSync(dir)) throw new Error(`Folder not found: ${args[0]}`);
  const folders = findRecipeFolders(dir);
  if (!folders.length) throw new Error(`No photos (jpg, png, webp) found in ${args[0]} or its subfolders.`);
  const slugs = folders.map((f, i) => slugify(path.basename(f)) || `recipe-${i + 1}`);
  const dupes = slugs.filter((s, i) => slugs.indexOf(s) !== i);
  if (dupes.length) throw new Error(`Two folders make the same recipe name (${[...new Set(dupes)].join(', ')}). Rename one.`);
  if (!flags.force) {
    const existing = slugs.filter((s) => fs.existsSync(path.join(cwd, OUT_ROOT, s, PLAN_FILE)));
    if (existing.length) throw new Error(`A crop plan already exists for: ${existing.join(', ')}. Planning again would erase its choices. Use --force to start over.`);
  }
  const out = [];
  const built = [];
  for (const [i, f] of folders.entries()) {
    const p = await buildPlan(f, cwd, slugs[i]);
    built.push(p);
    const outDir = path.join(cwd, OUT_ROOT, p.recipe);
    fs.mkdirSync(outDir, { recursive: true });
    const planFile = path.join(outDir, PLAN_FILE);
    fs.writeFileSync(planFile, JSON.stringify(p, null, 2));
    out.push({ recipe: p.recipe, planFile: path.relative(cwd, planFile), photos: p.sources.length, titleKnown: !!p.title, categoryKnown: !!p.category, ingredients: p.ingredients.length });
  }
  const ask = needsInput(built, strayFolders(dir));
  console.log(JSON.stringify({ recipes: out, needsInput: ask, nextStep: 'Ask about each item in needsInput (one question at a time). Then view each photo, fill outputs[role].source and crop, then: npx --no-install cirg images apply <planFile or results/images>' }, null, 2));
  return 0;
}

function findPlans(target) {
  if (fs.statSync(target).isFile()) return [target];
  const direct = path.join(target, PLAN_FILE);
  if (fs.existsSync(direct)) return [direct];
  return fs.readdirSync(target, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(target, e.name, PLAN_FILE)))
    .map((e) => path.join(target, e.name, PLAN_FILE))
    .sort();
}

async function applyOne(planFile, cwd, only) {
  const p = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  const problems = validatePlan(p, only);
  if (problems.length) return { recipe: p.recipe, ok: false, problems };
  const outDir = path.dirname(planFile);
  const written = [];
  const skipped = [];
  const failed = [];
  for (const role of ROLE_NAMES) {
    if (only && !only.includes(role)) continue;
    const spec = p.outputs[role];
    if (!spec?.source) { skipped.push(role); continue; }
    try {
      const { buffer, crop, fitted, missing, warnings } = await renderRole(role, spec, p, path.resolve(cwd, p.sourceDir, spec.source));
      const file = path.join(outDir, `${role}.jpg`);
      fs.writeFileSync(file, buffer);
      written.push({ role, file: path.relative(cwd, file), crop, ...(Object.keys(fitted).length ? { fontSizes: fitted } : {}), ...(warnings.length ? { warnings } : {}), ...(missing.length ? { warning: `The font has no glyph for: ${missing.join(' ')}. Those characters are drawn as empty boxes.` } : {}) });
    } catch (e) {
      failed.push({ role, error: e.message });
    }
  }
  const existing = ROLE_NAMES.filter((r) => fs.existsSync(path.join(outDir, `${r}.jpg`))).map((r) => ({ role: r, file: path.join(outDir, `${r}.jpg`) }));
  let sheet = null;
  if (existing.length) {
    sheet = path.join(outDir, 'contact-sheet.jpg');
    await contactSheet(existing, sheet);
  }
  return { recipe: p.recipe, ok: !failed.length, written, skipped, failed, contactSheet: sheet && path.relative(cwd, sheet) };
}

async function apply({ args, flags, cwd }) {
  const target = path.resolve(cwd, args[0] ?? OUT_ROOT);
  if (!fs.existsSync(target)) throw new Error(`Not found: ${args[0] ?? OUT_ROOT}. Run: npx --no-install cirg images plan <photo-folder>`);
  if (flags.only === true) throw new Error('Use --only=role,role (with an equals sign).');
  const only = typeof flags.only === 'string' ? flags.only.split(',').map((s) => s.trim()) : null;
  if (only) {
    const bad = only.filter((r) => !ROLE_NAMES.includes(r));
    if (bad.length) throw new Error(`Unknown role(s): ${bad.join(', ')}. Known: ${ROLE_NAMES.join(', ')}`);
  }
  const plans = findPlans(target);
  if (!plans.length) throw new Error(`No ${PLAN_FILE} under ${path.relative(cwd, target) || '.'}. Run: npx --no-install cirg images plan <photo-folder>`);
  const results = [];
  for (const f of plans) results.push(await applyOne(f, cwd, only));
  console.log(JSON.stringify(results, null, 2));
  return results.every((r) => r.ok) ? 0 : 1;
}

export default async function images(ctx) {
  const sub = ctx.args[0];
  const rest = { ...ctx, args: ctx.args.slice(1) };
  if (sub === 'plan') return plan(rest);
  if (sub === 'apply') return apply(rest);
  throw new Error('Usage: cirg images plan <photo-folder> | cirg images apply [plan.json|folder] [--only=role,role]');
}
