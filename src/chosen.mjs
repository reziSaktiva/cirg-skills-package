// Which skills this editor uses (ADR 0025). Saved in cirg.json in the work folder; not secret, so not in .env.
// No file (or an unreadable one) means every skill is chosen, so older installs keep working as before.
import fs from 'node:fs';
import path from 'node:path';
import { SKILL_SERVICES, SKILL_OPTIONAL_SERVICES } from './services.mjs';

export const CONFIG_FILE = 'cirg.json';
export const JOB_SKILLS = Object.keys(SKILL_SERVICES);
// Short names an agent or editor may use for a job.
export const JOB_ALIASES = {
  keywords: 'cirg-keyword-research', 'keyword-research': 'cirg-keyword-research',
  recipe: 'cirg-create-recipe-draft', 'recipe-draft': 'cirg-create-recipe-draft', draft: 'cirg-create-recipe-draft',
  images: 'cirg-image-edit', 'image-edit': 'cirg-image-edit',
  videos: 'cirg-create-short-videos', video: 'cirg-create-short-videos', 'short-videos': 'cirg-create-short-videos',
};

export function resolveJobs(list) {
  const names = list.flatMap((a) => String(a).split(',')).map((a) => a.trim().toLowerCase()).filter(Boolean);
  if (names.includes('all')) return [...JOB_SKILLS];
  const out = names.map((n) => JOB_ALIASES[n] ?? n);
  const bad = out.filter((n) => !JOB_SKILLS.includes(n));
  if (bad.length || !out.length) throw new Error(`Unknown job "${bad.join(',') || list.join(' ')}". Use all or any of: keywords, recipe, images, videos.`);
  return JOB_SKILLS.filter((s) => out.includes(s)); // registry order, no duplicates
}

// The chosen skills, or null when nothing was chosen yet (then every skill counts).
export function readChosen(cwd) {
  try {
    const skills = JSON.parse(fs.readFileSync(path.join(cwd, CONFIG_FILE), 'utf8').replace(/^﻿/, '')).skills;
    if (!Array.isArray(skills)) return null;
    const known = skills.filter((s) => JOB_SKILLS.includes(s));
    return known.length ? known : null;
  } catch { return null; }
}

export const chosenSkills = (cwd) => readChosen(cwd) ?? [...JOB_SKILLS];

// Keep any other keys the file has.
export function writeChosen(cwd, skills) {
  const file = path.join(cwd, CONFIG_FILE);
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')); } catch {}
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) cfg = {};
  cfg.skills = skills;
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n');
}

// Every service the chosen skills need or can use, in registry order.
export function servicesFor(skills, { optional = true } = {}) {
  const set = new Set(skills.flatMap((s) => [...(SKILL_SERVICES[s] ?? []), ...(optional ? SKILL_OPTIONAL_SERVICES[s] ?? [] : [])]));
  return [...set];
}
