// What this work folder is set up for, in cirg.json (not secret, so not in .env):
//   skills: the jobs the editor does (ADR 0025). No file, or no known skill in it, means every skill, so older installs keep working.
//   agents: the agents `cirg init` set up (rules file and Ahrefs MCP config).
import fs from 'node:fs';
import path from 'node:path';
import { SKILL_SERVICES, SKILL_OPTIONAL_SERVICES, SERVICES_OFFERED_LATER } from './services.mjs';
import { readJsonFile } from './json.mjs';

export const CONFIG_FILE = 'cirg.json';
export const JOB_SKILLS = Object.keys(SKILL_SERVICES);
// Short names an agent or editor may use for a job.
export const JOB_ALIASES = {
  keywords: 'cirg-keyword-research', 'keyword-research': 'cirg-keyword-research',
  recipe: 'cirg-create-recipe-draft', 'recipe-draft': 'cirg-create-recipe-draft', draft: 'cirg-create-recipe-draft',
  roundup: 'cirg-create-roundup-draft', roundups: 'cirg-create-roundup-draft', 'roundup-draft': 'cirg-create-roundup-draft',
  images: 'cirg-image-edit', 'image-edit': 'cirg-image-edit',
  videos: 'cirg-create-short-videos', video: 'cirg-create-short-videos', 'short-videos': 'cirg-create-short-videos',
  'full-videos': 'cirg-create-full-videos', 'full-video': 'cirg-create-full-videos', youtube: 'cirg-create-full-videos',
  posts: 'cirg-schedule-posts', post: 'cirg-schedule-posts', social: 'cirg-schedule-posts', buffer: 'cirg-schedule-posts',
};

export function resolveJobs(list) {
  const names = list.flatMap((a) => String(a).split(',')).map((a) => a.trim().toLowerCase()).filter(Boolean);
  if (names.includes('all')) return [...JOB_SKILLS];
  const out = names.map((n) => JOB_ALIASES[n] ?? n);
  const bad = out.filter((n) => !JOB_SKILLS.includes(n));
  if (bad.length || !out.length) throw new Error(`Unknown job "${bad.join(',') || list.join(' ')}". Use all or any of: keywords, recipe, roundup, images, videos, full-videos, posts.`);
  return JOB_SKILLS.filter((s) => out.includes(s)); // registry order, no duplicates
}

export function readConfig(cwd) {
  try {
    const cfg = readJsonFile(path.join(cwd, CONFIG_FILE));
    return cfg && typeof cfg === 'object' && !Array.isArray(cfg) ? cfg : {};
  } catch { return {}; }
}

// Merge keys into cirg.json, keeping any others.
export function writeConfig(cwd, patch) {
  fs.writeFileSync(path.join(cwd, CONFIG_FILE), JSON.stringify({ ...readConfig(cwd), ...patch }, null, 2) + '\n');
}

// The chosen skills, or null when nothing was chosen yet (then every skill counts).
export function readChosen(cwd) {
  const skills = readConfig(cwd).skills;
  if (!Array.isArray(skills)) return null;
  const known = skills.filter((s) => JOB_SKILLS.includes(s));
  return known.length ? known : null;
}

export const chosenSkills = (cwd) => readChosen(cwd) ?? [...JOB_SKILLS];
export const writeChosen = (cwd, skills) => writeConfig(cwd, { skills });

// The agents init set up here, or null for an install older than this.
export function readAgents(cwd) {
  const agents = readConfig(cwd).agents;
  const list = Array.isArray(agents) ? agents.filter((a) => typeof a === 'string') : [];
  return list.length ? list : null;
}

// Every service the chosen skills need or can use up front, in registry order.
export function servicesFor(skills, { optional = true } = {}) {
  const set = new Set(skills.flatMap((s) => [...(SKILL_SERVICES[s] ?? []), ...(optional ? (SKILL_OPTIONAL_SERVICES[s] ?? []).filter((n) => !SERVICES_OFFERED_LATER[s]?.includes(n)) : [])]));
  return [...set];
}
