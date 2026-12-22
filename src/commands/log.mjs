import fs from 'node:fs';
import path from 'node:path';
import { PURPOSE_NAMES, ROLE_NAMES } from '../images/roles.mjs';
import { latestImage, imageTypeDir } from './images.mjs';
import { unix, logFile } from '../paths.mjs';

// One log file per skill: logs/<skill>/log.md, one table row per run (per image or video for those two).
// The code writes the rows so every run looks the same; the skill only passes the facts.
export const LOG_SKILLS = ['keywords', 'images', 'videos', 'draft-recipe', 'draft-roundup'];

const TITLES = { keywords: 'Keyword research log', images: 'Image edit log', videos: 'Video edit log', 'draft-recipe': 'Recipe draft log', 'draft-roundup': 'Roundup draft log' };
const EXTRA = { keywords: 'cost', images: null, videos: null, 'draft-recipe': 'draft-recipe', 'draft-roundup': 'draft-roundup' };
const TYPED = ['images', 'videos'];
const DRAFT_LOGS = ['draft-recipe', 'draft-roundup']; // their rows also carry the WordPress draft link
export const STATUSES = ['done', 'partly done', 'failed', 'not made'];

export function columns(skill) {
  return ['title', 'date', 'time', ...(TYPED.includes(skill) ? ['type'] : []), 'status', 'path results', ...(EXTRA[skill] ? [EXTRA[skill]] : []), 'notes'];
}

const cell = (v) => String(v ?? '').replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim();
const pad = (n) => String(n).padStart(2, '0');


export function header(skill) {
  const cols = columns(skill);
  return `# ${TITLES[skill]}\n\nOne row per run, newest at the bottom. Local time.\n\n| ${cols.join(' | ')} |\n| ${cols.map(() => '---').join(' | ')} |\n`;
}

/** Makes logs/<skill>/log.md with its header when it is not there yet. Returns true if it was created. */
export function ensureLog(cwd, skill) {
  const file = logFile(cwd, skill);
  if (fs.existsSync(file)) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, header(skill));
  return true;
}

/** rows: objects keyed by column name; date and time are filled in from `now`. Returns the log file path. */
export function appendRows(cwd, skill, rows, now = new Date()) {
  if (!LOG_SKILLS.includes(skill)) throw new Error(`Unknown log "${skill}". Use one of: ${LOG_SKILLS.join(', ')}.`);
  ensureLog(cwd, skill);
  const file = logFile(cwd, skill);
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const cols = columns(skill);
  const lines = rows.map((r) => `| ${cols.map((c) => cell(c === 'date' ? date : c === 'time' ? time : r[c])).join(' | ')} |`);
  const text = fs.readFileSync(file, 'utf8');
  fs.appendFileSync(file, (text.endsWith('\n') ? '' : '\n') + lines.join('\n') + '\n');
  return file;
}

function text(flags, name, required) {
  const v = flags[name];
  if (v === undefined) {
    if (required) throw new Error(`Missing --${name}="..." (with an equals sign).`);
    return '';
  }
  if (typeof v !== 'string') throw new Error(`Use --${name}="..." (with an equals sign and a value).`);
  if (!v.trim() && required) throw new Error(`Missing a value for --${name}="...".`);
  return v.trim(); // an optional flag given empty counts as left out
}

function rowFromFlags(skill, flags, cwd) {
  const status = text(flags, 'status', true);
  const allowed = TYPED.includes(skill) ? STATUSES : STATUSES.filter((s) => s !== 'not made');
  if (!allowed.includes(status)) throw new Error(`--status must be one of: ${allowed.join(', ')}.`);
  const row = { title: text(flags, 'title', true), status, 'path results': text(flags, 'path', status !== 'failed'), notes: text(flags, 'notes') };
  if (path.isAbsolute(row['path results'])) row['path results'] = unix(path.relative(cwd, row['path results']));
  if (TYPED.includes(skill)) row.type = text(flags, 'type', true);
  else if (flags.type !== undefined) throw new Error(`--type is only for the images and videos logs.`);
  if (skill === 'keywords') {
    const units = text(flags, 'units');
    if (units && !/^\d+$/.test(units)) throw new Error('--units must be a whole number, like --units=1400.');
    row.cost = units ? `about ${Number(units).toLocaleString('en-US')} Ahrefs units (estimate)` : '';
  } else if (flags.units !== undefined) throw new Error('--units is only for the keywords log.');
  if (DRAFT_LOGS.includes(skill)) row[EXTRA[skill]] = text(flags, 'draft') || 'not posted';
  else if (flags.draft !== undefined) throw new Error(`--draft is only for the ${DRAFT_LOGS.join(' and ')} logs.`);
  return row;
}

const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

/**
 * One row per image of one recipe: made, made with a note, or not made. Reads the plan and the render report in
 * projects/<recipe>/images/ and points each row at the newest version in output/<recipe>/images/<type>/.
 */
export function imageRows(cwd, target, extraNotes = '', only = null) {
  const dir = path.resolve(cwd, target);
  const planFile = fs.existsSync(dir) && fs.statSync(dir).isFile() ? dir
    : [path.join(dir, 'crop-plan.json'), path.join(dir, 'images', 'crop-plan.json')].find((f) => fs.existsSync(f)) ?? path.join(dir, 'crop-plan.json');
  const plan = readJson(planFile);
  if (!plan) throw new Error(`No crop-plan.json in ${target}. Give the recipe folder, like projects/<recipe>.`);
  const report = readJson(path.join(path.dirname(planFile), 'render-report.json')) ?? {};
  const title = plan.title || plan.recipe;
  const rel = (f) => unix(path.relative(cwd, f));
  return ROLE_NAMES.filter((r) => !only || only.includes(r)).map((role) => {
    const file = latestImage(cwd, plan.recipe, role);
    const base = { title, type: PURPOSE_NAMES[role] };
    if (!file) {
      const why = plan.outputs?.[role]?.source ? 'It could not be made.' : 'No photo of the right kind was available.';
      return { ...base, status: 'not made', 'path results': rel(imageTypeDir(cwd, plan.recipe, role)) + '/', notes: [why, extraNotes].filter(Boolean).join(' ') };
    }
    const warnings = (report[role] ?? []).map((m) => m.replace(/^[a-z-]+:\s*/, ''));
    return { ...base, status: 'done', 'path results': rel(file), notes: [...warnings, extraNotes].filter(Boolean).join(' ') };
  });
}

export default async function log({ args, flags, cwd }) {
  const [sub, skill, target] = args;
  if (sub === 'add') {
    if (!LOG_SKILLS.includes(skill)) throw new Error(`Usage: cirg log add <${LOG_SKILLS.join('|')}> --title=... --status=... --path=...`);
    const file = appendRows(cwd, skill, [rowFromFlags(skill, flags, cwd)]);
    console.log(JSON.stringify({ logged: 1, file: unix(path.relative(cwd, file)) }, null, 2));
    return 0;
  }
  if (sub === 'images') {
    const folder = skill;
    if (!folder) throw new Error('Usage: cirg log images <projects/recipe> [--only=role,role] [--notes="..."]');
    if (flags.only === true) throw new Error('Use --only=role,role (with an equals sign).');
    const only = typeof flags.only === 'string' ? flags.only.split(',').map((s) => s.trim()).filter(Boolean) : null;
    const bad = (only ?? []).filter((r) => !ROLE_NAMES.includes(r));
    if (bad.length) throw new Error(`Unknown role(s): ${bad.join(', ')}. Known: ${ROLE_NAMES.join(', ')}`);
    const rows = imageRows(cwd, folder, text(flags, 'notes'), only);
    const file = appendRows(cwd, 'images', rows);
    console.log(JSON.stringify({ logged: rows.length, notMade: rows.filter((r) => r.status === 'not made').length, file: unix(path.relative(cwd, file)) }, null, 2));
    return 0;
  }
  throw new Error('Usage: cirg log add <skill> --title=... --status=... --path=...  |  cirg log images <projects/recipe>');
}
