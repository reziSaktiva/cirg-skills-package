import fs from 'node:fs';
import path from 'node:path';
import { buildPlan, findFootageFolders, planDuration, recipeSlug, strayClipFolders, validatePlan, OUTPUTS } from '../video/plan.mjs';
import { probe } from '../video/ffmpeg.mjs';
import { clipSheet, renderOutput } from '../video/render.mjs';

const OUT_ROOT = path.join('results', 'videos');
const PLAN_FILE = 'cut-plan.json';
const usage = (what) => `Usage: cirg video ${what}`;

function findPlans(target) {
  if (fs.statSync(target).isFile()) return [target];
  const direct = path.join(target, PLAN_FILE);
  if (fs.existsSync(direct)) return [direct];
  return fs.readdirSync(target, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(target, e.name, PLAN_FILE)))
    .map((e) => path.join(target, e.name, PLAN_FILE))
    .sort();
}

async function plan({ args, flags, cwd }) {
  if (!args[0]) throw new Error(usage('plan <footage-folder>   (one recipe with side/ and top/, or a folder of recipe folders)'));
  const dir = path.resolve(cwd, args[0]);
  if (!fs.existsSync(dir)) throw new Error(`Folder not found: ${args[0]}`);
  const folders = findFootageFolders(dir);
  if (!folders.length) throw new Error(`No video clips found in side/ or top/ inside ${args[0]} or its subfolders.`);
  const slugs = folders.map((f, i) => recipeSlug(f) || `recipe-${i + 1}`);
  const dupes = slugs.filter((s, i) => slugs.indexOf(s) !== i);
  if (dupes.length) throw new Error(`Two folders make the same recipe name (${[...new Set(dupes)].join(', ')}). Rename one.`);
  if (!flags.force) {
    const existing = slugs.filter((s) => fs.existsSync(path.join(cwd, OUT_ROOT, s, PLAN_FILE)));
    if (existing.length) throw new Error(`A cut plan already exists for: ${existing.join(', ')}. Planning again would erase its choices. Use --force to start over.`);
  }
  const recipes = [];
  for (const [i, f] of folders.entries()) {
    const p = await buildPlan(f, cwd, slugs[i]);
    const outDir = path.join(cwd, OUT_ROOT, p.recipe);
    // Starting over: drop videos and contact sheets that belong to the old plan.
    if (flags.force) for (const old of [...Object.keys(OUTPUTS).map((n) => `${n}.mp4`), 'frames']) fs.rmSync(path.join(outDir, old), { recursive: true, force: true });
    fs.mkdirSync(outDir, { recursive: true });
    const planFile = path.join(outDir, PLAN_FILE);
    fs.writeFileSync(planFile, JSON.stringify(p, null, 2));
    const stray = strayClipFolders(f);
    recipes.push({ recipe: p.recipe, planFile: path.relative(cwd, planFile), clips: p.clips.length, seconds: Math.round(p.clips.reduce((t, c) => t + c.duration, 0)), notes: p.notes, ...(stray.length ? { needsInput: stray.map((s) => `Clips in "${s}/" are neither side nor top. Ask what they are.`) } : {}) });
  }
  console.log(JSON.stringify({ recipes, nextStep: 'Run: npm run cirg:video -- frames <planFile>. View the contact sheets, fill outputs.reel.segments and outputs.story.segments in the plan, then: npm run cirg:video -- apply <planFile or results/videos>' }, null, 2));
  return 0;
}

async function frames({ args, flags, cwd }) {
  const target = path.resolve(cwd, args[0] ?? OUT_ROOT);
  if (!fs.existsSync(target)) throw new Error(`Not found: ${args[0] ?? OUT_ROOT}. Run: npm run cirg:video -- plan <footage-folder>`);
  const plans = findPlans(target);
  if (!plans.length) throw new Error(`No ${PLAN_FILE} under ${path.relative(cwd, target) || '.'}. Run: npm run cirg:video -- plan <footage-folder>`);
  const results = [];
  for (const f of plans) {
    const p = JSON.parse(fs.readFileSync(f, 'utf8'));
    const out = [];
    // --rendered only makes sheets of the finished videos: the raw clips were already looked at.
    for (const c of flags.rendered ? [] : p.clips) {
      const sheet = path.join(path.dirname(f), 'frames', `${c.angle}-${path.parse(c.file).name}.jpg`);
      const { interval, scenes } = await clipSheet(path.resolve(cwd, p.sourceDir, c.angle, c.file), c, sheet);
      out.push({ clip: `${c.angle}/${c.file}`, seconds: c.duration, sheet: path.relative(cwd, sheet), secondsPerTile: interval, tilesPerRow: 6, sceneChangesAt: scenes });
    }
    if (flags.rendered) {
      // The finished videos, so the cuts can be checked by eye after `apply`.
      for (const name of Object.keys(OUTPUTS)) {
        const file = path.join(path.dirname(f), `${name}.mp4`);
        if (!fs.existsSync(file)) continue;
        const info = await probe(file);
        const sheet = path.join(path.dirname(f), 'frames', `finished-${name}.jpg`);
        const { interval } = await clipSheet(file, info, sheet, { scenes: false });
        out.push({ clip: `${name}.mp4 (finished)`, seconds: info.duration, size: `${info.width}x${info.height}`, sheet: path.relative(cwd, sheet), secondsPerTile: interval, tilesPerRow: 6 });
      }
    }
    results.push({ recipe: p.recipe, clips: out });
  }
  console.log(JSON.stringify(results, null, 2));
  return 0;
}

async function applyOne(planFile, cwd, only) {
  const p = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  const problems = validatePlan(p, only);
  if (problems.length) return { recipe: p.recipe, ok: false, problems };
  const source = path.resolve(cwd, p.sourceDir);
  if (!fs.existsSync(source)) return { recipe: p.recipe, ok: false, problems: [`The footage folder "${p.sourceDir}" was not found from here. Run this from the folder where you ran plan (the work folder), or plan again.`] };
  const outDir = path.dirname(planFile);
  const written = [];
  const skipped = [];
  const failed = [];
  for (const name of Object.keys(OUTPUTS)) {
    if (only && !only.includes(name)) continue;
    if (!p.outputs?.[name]?.segments?.length) { skipped.push(name); continue; }
    try {
      const file = await renderOutput(p, name, path.resolve(cwd, p.sourceDir), path.join(outDir, `${name}.mp4`));
      written.push({ output: name, file: path.relative(cwd, file), seconds: Math.round(planDuration(p.outputs[name].segments) * 10) / 10, captions: p.outputs[name].captions?.length ?? 0, music: p.outputs[name].music ?? null });
    } catch (e) {
      failed.push({ output: name, error: e.message });
    }
  }
  const noMusic = written.filter((w) => !w.music).map((w) => w.output);
  return { recipe: p.recipe, ok: !failed.length, written, skipped, failed, ...(noMusic.length ? { askUser: `No music yet on: ${noMusic.join(', ')}. Ask the editor which track each video should use (reel and story can differ; see skills/cirg-video-edit/assets/music/README.md), set "music" on that output in the plan, then apply again.` } : {}) };
}

async function apply({ args, flags, cwd }) {
  const target = path.resolve(cwd, args[0] ?? OUT_ROOT);
  if (!fs.existsSync(target)) throw new Error(`Not found: ${args[0] ?? OUT_ROOT}. Run: npm run cirg:video -- plan <footage-folder>`);
  if (flags.only === true) throw new Error('Use --only=reel or --only=story (with an equals sign).');
  const only = typeof flags.only === 'string' ? flags.only.split(',').map((s) => s.trim()) : null;
  if (only) {
    const bad = only.filter((r) => !OUTPUTS[r]);
    if (bad.length) throw new Error(`Unknown output(s): ${bad.join(', ')}. Known: ${Object.keys(OUTPUTS).join(', ')}`);
  }
  const plans = findPlans(target);
  if (!plans.length) throw new Error(`No ${PLAN_FILE} under ${path.relative(cwd, target) || '.'}. Run: npm run cirg:video -- plan <footage-folder>`);
  const results = [];
  for (const f of plans) results.push(await applyOne(f, cwd, only));
  console.log(JSON.stringify(results, null, 2));
  return results.every((r) => r.ok) ? 0 : 1;
}

export default async function video(ctx) {
  const sub = ctx.args[0];
  const rest = { ...ctx, args: ctx.args.slice(1) };
  if (sub === 'plan') return plan(rest);
  if (sub === 'frames') return frames(rest);
  if (sub === 'apply') return apply(rest);
  throw new Error('Usage: cirg video plan <footage-folder> | cirg video frames [plan.json|folder] | cirg video apply [plan.json|folder] [--only=reel,story]');
}
