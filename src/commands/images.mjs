import fs from 'node:fs';
import path from 'node:path';
import { buildPlan, findRecipeFolders, needsInput, slugify, strayFolders, validatePlan } from '../images/plan.mjs';
import { ROLES, ROLE_NAMES } from '../images/roles.mjs';
import { contactSheet, renderRole } from '../images/render.mjs';
import { analyzePhoto, assignRoles } from '../images/auto.mjs';
import { FOOTAGE, PROJECTS, dropVersion, latestVersion, newVersion, outputPath, projectPath } from '../paths.mjs';
import { previewArticle } from '../images/article.mjs';
import { sendArticle } from '../images/send.mjs';
import { wpLogin } from './draft-files.mjs';

// Plans and the render report are working files: projects/<recipe>/images/. Finished images are versioned:
// output/<recipe>/images/<type>/v-N/<type>.jpg with the photo, crop and text that made it in v-N/assets/.
const PLAN_FILE = 'crop-plan.json';
const REPORT_FILE = 'render-report.json';
const planDir = (cwd, recipe) => path.join(cwd, projectPath(recipe, 'images'));
export const imageTypeDir = (cwd, recipe, role) => path.join(cwd, outputPath(recipe, 'images', role));
/** The newest image of one type, or null when it was never made. */
export function latestImage(cwd, recipe, role) {
  const v = latestVersion(imageTypeDir(cwd, recipe, role));
  const file = v && path.join(v, `${role}.jpg`);
  return file && fs.existsSync(file) ? file : null;
}

/** Reads the folder and writes one crop plan per recipe. Returns { dir, built, summaries }. */
async function makePlans({ args, flags, cwd }, usage) {
  const given = args[0] ?? (fs.existsSync(path.join(cwd, FOOTAGE)) ? FOOTAGE : null);
  if (!given) throw new Error(usage);
  const dir = path.resolve(cwd, given);
  if (!fs.existsSync(dir)) throw new Error(`Folder not found: ${given}`);
  const folders = findRecipeFolders(dir);
  if (!folders.length) throw new Error(`No photos (jpg, png, webp) found in ${given} or its subfolders.`);
  const slugs = folders.map((f, i) => slugify(path.basename(f)) || `recipe-${i + 1}`);
  const dupes = slugs.filter((s, i) => slugs.indexOf(s) !== i);
  if (dupes.length) throw new Error(`Two folders make the same recipe name (${[...new Set(dupes)].join(', ')}). Rename one.`);
  if (!flags.force) {
    const existing = slugs.filter((s) => fs.existsSync(path.join(planDir(cwd, s), PLAN_FILE)));
    if (existing.length) throw new Error(`A crop plan already exists for: ${existing.join(', ')}. Planning again would erase its choices. Use --force to start over.`);
  }
  const facts = { title: flags.title, category: flags.category, seconds: flags.seconds, ingredients: flags.ingredients };
  const named = Object.entries(facts).filter(([, v]) => v !== undefined);
  if (named.some(([, v]) => typeof v !== 'string')) throw new Error('Use --title="..." --category=... --seconds=30 --ingredients="Flour,Eggs" (with an equals sign).');
  if (named.length && folders.length > 1) throw new Error('--title, --category, --seconds and --ingredients work for one recipe at a time. For several recipes, fill each crop-plan.json.');
  if (facts.seconds !== undefined && !(/^\d{1,4}$/.test(facts.seconds) && Number(facts.seconds) >= 1 && Number(facts.seconds) <= 3600)) throw new Error('--seconds must be a whole number like 30.');
  const built = [];
  const summaries = [];
  for (const [i, f] of folders.entries()) {
    const p = await buildPlan(f, cwd, slugs[i]);
    if (facts.title) p.title = facts.title;
    if (facts.category) p.category = facts.category;
    if (facts.seconds) p.seconds = Number(facts.seconds);
    if (facts.ingredients) p.ingredients = facts.ingredients.split(',').map((x) => x.trim()).filter(Boolean);
    built.push({ plan: p, folder: f });
    summaries.push({ recipe: p.recipe, photos: p.sources.length, titleKnown: !!p.title, categoryKnown: !!p.category, ingredients: p.ingredients.length });
  }
  return { dir, built, summaries };
}

function writePlan(p, cwd) {
  const outDir = planDir(cwd, p.recipe);
  fs.mkdirSync(outDir, { recursive: true });
  const planFile = path.join(outDir, PLAN_FILE);
  fs.writeFileSync(planFile, JSON.stringify(p, null, 2));
  fs.rmSync(path.join(outDir, REPORT_FILE), { force: true }); // a new plan starts a new warning report; output/ versions stay
  return planFile;
}

async function plan(ctx) {
  const { flags } = ctx;
  const { dir, built, summaries } = await makePlans(ctx, 'Usage: cirg images plan <photo-folder>   (one recipe, or a folder of recipe folders)');
  const recipes = built.map(({ plan: p }, i) => ({ recipe: p.recipe, planFile: path.relative(ctx.cwd, writePlan(p, ctx.cwd)), ...summaries[i] }));
  const ask = needsInput(built.map((b) => b.plan), flags['loose-only'] ? [] : strayFolders(dir));
  console.log(JSON.stringify({ recipes, needsInput: ask, nextStep: 'Ask about each item in needsInput (one question at a time). Then view each photo, fill outputs[role].source and crop, then: npm run cirg:images -- apply <planFile or projects>' }, null, 2));
  return 0;
}

// Plans, picks photos and crops by itself, and renders when nothing is missing.
async function auto(ctx) {
  const { cwd, flags } = ctx;
  const { dir, built } = await makePlans(ctx, 'Usage: cirg images auto <photo-folder>   (one recipe, or a folder of recipe folders)');
  const kinds = { closeUp: flags['close-up'], wide: flags.wide, side: flags.side, flat: flags.flat };
  const named = Object.entries(kinds).filter(([, v]) => v !== undefined);
  if (named.some(([, v]) => typeof v !== 'string')) throw new Error('Use --close-up=file --wide=file --side=file --flat=file (with an equals sign).');
  if (named.length && built.length > 1) throw new Error('Naming photos with --close-up, --wide, --side or --flat works for one recipe at a time. Run auto once per recipe folder.');
  const recipes = [];
  for (const { plan: p, folder } of built) {
    for (const [, v] of named) {
      if (!p.sources.some((s) => s.file === v)) throw new Error(`Photo "${v}" is not in ${path.relative(cwd, folder) || '.'}. Photos: ${p.sources.map((s) => s.file).join(', ')}`);
    }
    const analyses = [];
    for (const s of p.sources) analyses.push(await analyzePhoto(path.join(folder, s.file), s.file));
    const { outputs, ingredientCandidate } = assignRoles(analyses, kinds);
    for (const [role, v] of Object.entries(outputs)) Object.assign(p.outputs[role], v);
    const planFile = writePlan(p, cwd);
    recipes.push({ recipe: p.recipe, planFile: path.relative(cwd, planFile), assigned: Object.fromEntries(Object.entries(outputs).map(([r, v]) => [r, v.source])), ingredientCandidate });
  }
  const ask = needsInput(built.map((b) => b.plan), flags['loose-only'] ? [] : strayFolders(dir));
  const confidence = named.length ? 'named' : built.some((b) => b.plan.sources.length > 1) ? 'low' : 'high';
  const note = confidence === 'low' ? 'Photo kinds were guessed from sharpness only. Check the assigned photos by looking at the original photos before using the images.' : undefined;
  const blocking = ask.filter((n) => !n.optional);
  if (blocking.length) {
    console.log(JSON.stringify({ confidence, note, recipes, needsInput: ask, rendered: false, nextStep: 'Ask about each item in needsInput (one question at a time), put the answers in the crop plans, then run: npm run cirg:images -- apply projects' }, null, 2));
    return 0;
  }
  const results = [];
  for (const r of recipes) results.push(await applyOne(path.resolve(cwd, r.planFile), cwd, null));
  console.log(JSON.stringify({ confidence, note, recipes, needsInput: ask, rendered: true, results, nextStep: 'Open each contact sheet and fix warnings. The ingredient image needs labels: set outputs.ingredient.source to the ingredientCandidate and add labels, then apply --only=ingredient.' }, null, 2));
  return results.every((r) => r.ok) ? 0 : 1;
}

// A plan file, a folder with one (projects/<recipe>/images), a recipe folder (projects/<recipe>), or projects/ itself.
function findPlans(target) {
  if (fs.statSync(target).isFile()) return [target];
  for (const direct of [path.join(target, PLAN_FILE), path.join(target, 'images', PLAN_FILE)]) if (fs.existsSync(direct)) return [direct];
  return fs.readdirSync(target, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => path.join(target, e.name, 'images', PLAN_FILE))
    .filter((f) => fs.existsSync(f))
    .sort();
}

// What made one version, kept next to it so it can be checked or made again: the photo, the crop and the text.
function writeAssets(dir, role, spec, p, sourceFile, crop) {
  const assets = path.join(dir, 'assets');
  fs.copyFileSync(sourceFile, path.join(assets, `source${path.extname(sourceFile).toLowerCase()}`));
  fs.writeFileSync(path.join(assets, 'crop.json'), JSON.stringify({ role, source: spec.source, sourceDir: p.sourceDir, photo: spec.photo, crop, ...(spec.focus ? { focus: spec.focus } : {}) }, null, 2));
  const text = ROLES[role].text ? ROLES[role].text(p) : null;
  if (text || spec.labels?.length) fs.writeFileSync(path.join(assets, 'text.json'), JSON.stringify({ ...(text ? { text } : {}), ...(spec.labels?.length ? { labels: spec.labels } : {}) }, null, 2));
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
    let dir = null;
    try {
      const sourceFile = path.resolve(cwd, p.sourceDir, spec.source);
      const { buffer, crop, fitted, warnings } = await renderRole(role, spec, p, sourceFile);
      dir = newVersion(imageTypeDir(cwd, p.recipe, role)); // only once the image is made, so a failure leaves no empty version
      const file = path.join(dir, `${role}.jpg`);
      fs.writeFileSync(file, buffer);
      writeAssets(dir, role, spec, p, sourceFile, crop);
      written.push({ role, version: path.basename(dir), file: path.relative(cwd, file), crop, ...(Object.keys(fitted).length ? { fontSizes: fitted } : {}), ...(warnings.length ? { warnings } : {}) });
    } catch (e) {
      if (dir) dropVersion(dir);
      failed.push({ role, error: e.message });
    }
  }
  // The log reads this to say which images may need a look; later `--only` runs keep what earlier runs found.
  const reportFile = path.join(outDir, REPORT_FILE);
  let report = {};
  try { report = JSON.parse(fs.readFileSync(reportFile, 'utf8')); } catch { /* first run */ }
  for (const w of written) report[w.role] = (w.warnings ?? []).map((x) => x.message);
  for (const f of failed) delete report[f.role];
  if (written.length || failed.length) fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
  // The contact sheet shows the newest version of every type, so it is remade after any change.
  const existing = ROLE_NAMES.map((r) => ({ role: r, file: latestImage(cwd, p.recipe, r) })).filter((x) => x.file);
  let sheet = null;
  if (existing.length) {
    sheet = path.join(cwd, outputPath(p.recipe, 'images', 'contact-sheet.jpg'));
    await contactSheet(existing, sheet);
  }
  return { recipe: p.recipe, ok: !failed.length, written, skipped, failed, contactSheet: sheet && path.relative(cwd, sheet) };
}

async function apply({ args, flags, cwd }) {
  const target = path.resolve(cwd, args[0] ?? PROJECTS);
  if (!fs.existsSync(target)) throw new Error(`Not found: ${args[0] ?? PROJECTS}. Run: npm run cirg:images -- plan <photo-folder>`);
  if (flags.only === true) throw new Error('Use --only=role,role (with an equals sign).');
  const only = typeof flags.only === 'string' ? flags.only.split(',').map((s) => s.trim()) : null;
  if (only) {
    const bad = only.filter((r) => !ROLE_NAMES.includes(r));
    if (bad.length) throw new Error(`Unknown role(s): ${bad.join(', ')}. Known: ${ROLE_NAMES.join(', ')}`);
  }
  const plans = findPlans(target);
  if (!plans.length) throw new Error(`No ${PLAN_FILE} under ${path.relative(cwd, target) || '.'}. Run: npm run cirg:images -- plan <photo-folder>`);
  const results = [];
  for (const f of plans) results.push(await applyOne(f, cwd, only));
  console.log(JSON.stringify(results, null, 2));
  return results.every((r) => r.ok) ? 0 : 1;
}

const login = (cwd) => {
  const { user, password } = wpLogin(cwd);
  return { user, password: password.replace(/\s+/g, ' ') };
};

// The recipe's article on WordPress with its finished images in place, as a local page. It reads the site and never writes to it.
async function preview({ args, flags, cwd }) {
  const recipe = args[0] && path.basename(args[0]);
  if (!recipe) throw new Error('Usage: cirg images preview <recipe> [--post=<id>]');
  if (flags.post !== undefined && !/^\d+$/.test(flags.post)) throw new Error('Use --post=<number> (with an equals sign).');
  const result = await previewArticle({ cwd, recipe, postId: flags.post && Number(flags.post), ...login(cwd), latest: (role) => latestImage(cwd, recipe, role) });
  console.log(JSON.stringify(result, null, 2));
  return 0;
}

// The images of the approved preview into the WordPress draft. Run it only after the editor's yes.
async function send({ args, cwd }) {
  const recipe = args[0] && path.basename(args[0]);
  if (!recipe) throw new Error('Usage: cirg images send <recipe>');
  const result = await sendArticle({ cwd, recipe, ...login(cwd) });
  console.log(JSON.stringify(result, null, 2));
  return result.status === 'done' ? 0 : 1;
}

export default async function images(ctx) {
  const sub = ctx.args[0];
  const rest = { ...ctx, args: ctx.args.slice(1) };
  if (sub === 'plan') return plan(rest);
  if (sub === 'auto') return auto(rest);
  if (sub === 'apply') return apply(rest);
  if (sub === 'preview') return preview(rest);
  if (sub === 'send') return send(rest);
  throw new Error('Usage: cirg images plan [photo-folder] | cirg images auto [photo-folder] | cirg images apply [plan.json|folder] [--only=role,role] | cirg images preview <recipe> [--post=<id>] | cirg images send <recipe>   (photo folder defaults to footage/)');
}
