import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from '../src/cli.mjs';
import log, { appendRows, columns, imageRows, LOG_SKILLS } from '../src/commands/log.mjs';
import { createLogFolders, IGNORED, CIRG_SCRIPTS } from '../src/commands/init.mjs';
import { ensureGitignore } from '../src/env.mjs';
import { ROLE_NAMES, PURPOSE_NAMES } from '../src/images/roles.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-log-'));
const NOW = new Date(2026, 11, 11, 9, 5); // 2026-12-11 09:05 local
const quiet = async (fn) => {
  const orig = console.log;
  let out = '';
  console.log = (s) => { out += s; };
  try { return { code: await fn(), out }; } finally { console.log = orig; }
};
const lines = (f) => fs.readFileSync(f, 'utf8').trim().split('\n');

test('each skill has its own columns; cost, draft link and type only where asked', () => {
  assert.deepEqual(columns('keywords'), ['title', 'date', 'time', 'status', 'path results', 'cost', 'notes']);
  assert.deepEqual(columns('draft-recipe'), ['title', 'date', 'time', 'status', 'path results', 'draft-recipe', 'notes']);
  assert.deepEqual(columns('images'), ['title', 'date', 'time', 'type', 'status', 'path results', 'notes']);
  assert.deepEqual(columns('videos'), columns('images'));
});

test('appendRows makes the file with a header and adds rows in local time, newest last', () => {
  const dir = tmp();
  const file = appendRows(dir, 'keywords', [{ title: 'A', status: 'done', 'path results': 'output/keywords-research.md', cost: 'x', notes: '' }], NOW);
  appendRows(dir, 'keywords', [{ title: 'B | with pipe\nand newline', status: 'done', 'path results': 'p', cost: '', notes: 'n' }], NOW);
  const l = lines(file);
  assert.equal(l[0], '# Keyword research log');
  assert.equal(l.at(-4), '| title | date | time | status | path results | cost | notes |');
  assert.equal(l.at(-2), '| A | 2026-12-11 | 09:05 | done | output/keywords-research.md | x |  |');
  assert.equal(l.at(-1), '| B \\| with pipe and newline | 2026-12-11 | 09:05 | done | p |  | n |');
  assert.equal(file, path.join(dir, 'logs', 'keywords', 'log.md'));
});

test('add: keywords cost is shown as an estimate in units, and blank when not given', async () => {
  const dir = tmp();
  await quiet(() => log({ args: ['add', 'keywords'], flags: { title: '12 keywords', status: 'done', path: 'output/keywords-research.md', units: '1400', notes: 'Notion: yes' }, cwd: dir }));
  await quiet(() => log({ args: ['add', 'keywords'], flags: { title: 'none', status: 'failed', path: 'output/', notes: 'Ahrefs key missing' }, cwd: dir }));
  const l = lines(path.join(dir, 'logs', 'keywords', 'log.md'));
  assert.match(l.at(-2), /\| about 1,400 Ahrefs units \(estimate\) \| Notion: yes \|$/);
  assert.match(l.at(-1), /\| failed \| output\/ \|  \| Ahrefs key missing \|$/);
});

test('add: draft-recipe shows the WordPress link, or "not posted" when none was made', async () => {
  const dir = tmp();
  await quiet(() => log({ args: ['add', 'draft-recipe'], flags: { title: 'Stir fry', status: 'done', path: 'output/stir-fry/article-draft.md', draft: 'https://wp.example/edit/1' }, cwd: dir }));
  await quiet(() => log({ args: ['add', 'draft-recipe'], flags: { title: 'Soup', status: 'done', path: 'output/soup/article-draft.md' }, cwd: dir }));
  const l = lines(path.join(dir, 'logs', 'draft-recipe', 'log.md'));
  assert.match(l.at(-2), /\| https:\/\/wp\.example\/edit\/1 \|/);
  assert.match(l.at(-1), /\| not posted \|/);
});

test('add: refuses wrong columns, bad status, missing facts and unknown skills', async () => {
  const dir = tmp();
  const base = { title: 'T', status: 'done', path: 'p' };
  const bad = (args, flags, re) => assert.rejects(() => log({ args, flags: { ...base, ...flags }, cwd: dir }), re);
  await bad(['add', 'keywords'], { type: 'Reel' }, /--type is only/);
  await bad(['add', 'images'], {}, /Missing --type/);
  await bad(['add', 'images'], { type: 'Reel', units: '5' }, /--units is only/);
  await bad(['add', 'keywords'], { status: 'ok' }, /--status must be/);
  await bad(['add', 'keywords'], { units: '1.5k' }, /whole number/);
  await bad(['add', 'keywords'], { title: undefined }, /Missing --title/);
  await bad(['add', 'draft-recipe'], { units: '5' }, /--units is only/);
  await bad(['add', 'nope'], {}, /Usage/);
  assert.equal(fs.existsSync(path.join(dir, 'logs')), false);
});

test('add: videos rows carry the type, and an absolute path is stored relative to the folder', async () => {
  const dir = tmp();
  await quiet(() => log({ args: ['add', 'videos'], flags: { title: 'Garlic bread', type: 'Reel', status: 'done', path: path.join(dir, 'output', 'gb', 'videos', 'reel', 'v-1', 'reel.mp4') }, cwd: dir }));
  assert.match(lines(path.join(dir, 'logs', 'videos', 'log.md')).at(-1), /^\| Garlic bread \| \d{4}-\d{2}-\d{2} \| \d{2}:\d{2} \| Reel \| done \| output\/gb\/videos\/reel\/v-1\/reel\.mp4 \|  \|$/);
});

// Plan and report in projects/cake/images/; images in output/cake/images/<type>/v-N/ (pinterest has two versions).
function recipe(dir, { made, warnings = {}, sourceless = [] }) {
  const work = path.join(dir, 'projects', 'cake', 'images');
  fs.mkdirSync(work, { recursive: true });
  const outputs = Object.fromEntries(ROLE_NAMES.map((r) => [r, { source: sourceless.includes(r) ? null : 'a.jpg' }]));
  fs.writeFileSync(path.join(work, 'crop-plan.json'), JSON.stringify({ recipe: 'cake', title: 'Chocolate Cake', outputs }));
  for (const r of made) {
    for (const v of r === 'pinterest' ? [1, 2] : [1]) {
      const vdir = path.join(dir, 'output', 'cake', 'images', r, `v-${v}`);
      fs.mkdirSync(vdir, { recursive: true });
      fs.writeFileSync(path.join(vdir, `${r}.jpg`), 'x');
    }
  }
  fs.writeFileSync(path.join(work, 'render-report.json'), JSON.stringify(warnings));
  return 'projects/cake';
}

test('images: one row per image with its purpose name; left-out images are logged as not made', () => {
  const dir = tmp();
  const made = ROLE_NAMES.filter((r) => r !== 'ingredient');
  const target = recipe(dir, { made, sourceless: ['ingredient'], warnings: { pinterest: ['pinterest: the cropped area is smaller, so it was enlarged a lot and may look soft.'] } });
  const rows = imageRows(dir, target);
  assert.equal(rows.length, 8);
  assert.deepEqual(rows.map((r) => r.type), ROLE_NAMES.map((r) => PURPOSE_NAMES[r]));
  assert.ok(rows.every((r) => r.title === 'Chocolate Cake'));
  const pin = rows.find((r) => r.type === 'Pinterest pin');
  assert.equal(pin.status, 'done');
  assert.equal(pin['path results'], 'output/cake/images/pinterest/v-2/pinterest.jpg'); // the newest version
  assert.match(pin.notes, /^the cropped area is smaller/); // role name dropped from the note
  const ing = rows.find((r) => r.type === 'Ingredient');
  assert.equal(ing.status, 'not made');
  assert.match(ing.notes, /No photo of the right kind/);
  assert.equal(ing['path results'], 'output/cake/images/ingredient/');
  assert.ok(rows.every((r) => !ROLE_NAMES.includes(r.type) && !r.notes.includes('pinterest-hidden')), 'role names never reach the type or notes');
});

test('images: the command logs every image and reports how many were not made', async () => {
  const dir = tmp();
  const target = recipe(dir, { made: ['pinterest', 'story'], sourceless: [] });
  const { code, out } = await quiet(() => log({ args: ['images', target], flags: { notes: 'editor asked for a retry' }, cwd: dir }));
  assert.equal(code, 0);
  assert.deepEqual(JSON.parse(out), { logged: 8, notMade: 6, file: 'logs/images/log.md' });
  assert.equal(lines(path.join(dir, 'logs', 'images', 'log.md')).filter((l) => l.startsWith('| Chocolate Cake')).length, 8);
  await assert.rejects(() => log({ args: ['images', 'projects/missing'], flags: {}, cwd: dir }), /No crop-plan\.json/);
});

test('init: logs/ is gitignored, the four log files are made once, and the script exists', () => {
  const dir = tmp();
  assert.ok(IGNORED.includes('/logs/'));
  assert.equal(CIRG_SCRIPTS['cirg:log'], 'cirg log');
  assert.deepEqual(createLogFolders(dir), LOG_SKILLS.map((s) => `logs/${s}/`));
  for (const s of LOG_SKILLS) assert.ok(lines(path.join(dir, 'logs', s, 'log.md')).length >= 5);
  fs.appendFileSync(path.join(dir, 'logs', 'keywords', 'log.md'), '| kept |\n');
  assert.deepEqual(createLogFolders(dir), []);
  assert.match(fs.readFileSync(path.join(dir, 'logs', 'keywords', 'log.md'), 'utf8'), /\| kept \|/);
  assert.ok(ensureGitignore(dir, IGNORED).includes('/logs/'));
  assert.deepEqual(ensureGitignore(dir, ['logs/']), [], 'an editor who already has logs/ is not given a second line');
});

test('init does not create any agent folder for logs', () => {
  const dir = tmp();
  createLogFolders(dir);
  assert.deepEqual(fs.readdirSync(dir), ['logs']);
});

test('flags keep every "=" after the first, so links and notes are not cut', () => {
  const { flags } = parseArgs(['add', '--draft=https://x.test/wp-admin/post.php?post=12&action=edit', '--notes=a=b', '--force']);
  assert.equal(flags.draft, 'https://x.test/wp-admin/post.php?post=12&action=edit');
  assert.equal(flags.notes, 'a=b');
  assert.equal(flags.force, true);
});

test('add: an optional flag given empty counts as left out; a required one still fails', async () => {
  const dir = tmp();
  await quiet(() => log({ args: ['add', 'draft-recipe'], flags: { title: 'Cake', status: 'done', path: 'p', draft: '', notes: '' }, cwd: dir }));
  assert.match(lines(path.join(dir, 'logs', 'draft-recipe', 'log.md')).at(-1), /\| not posted \|  \|$/);
  await assert.rejects(() => log({ args: ['add', 'keywords'], flags: { title: '', status: 'done', path: 'p' }, cwd: dir }), /Missing a value for --title/);
});

test('add: "not made" is only a status for images and videos', async () => {
  const dir = tmp();
  const f = { title: 'T', status: 'not made', path: 'p' };
  await assert.rejects(() => log({ args: ['add', 'keywords'], flags: f, cwd: dir }), /--status must be one of: done, partly done, failed\./);
  await assert.rejects(() => log({ args: ['add', 'draft-recipe'], flags: f, cwd: dir }), /--status must be/);
  await quiet(() => log({ args: ['add', 'videos'], flags: { ...f, type: 'Story' }, cwd: dir }));
});

test('images: --only logs just the images that were re-rendered, and rejects unknown roles', async () => {
  const dir = tmp();
  const target = recipe(dir, { made: ROLE_NAMES });
  const { out } = await quiet(() => log({ args: ['images', target], flags: { only: 'pinterest,story' }, cwd: dir }));
  assert.equal(JSON.parse(out).logged, 2);
  const l = lines(path.join(dir, 'logs', 'images', 'log.md')).filter((x) => x.startsWith('| Chocolate Cake'));
  assert.deepEqual(l.map((x) => x.split(' | ')[3]), ['Pinterest pin', 'Instagram story']);
  await assert.rejects(() => log({ args: ['images', target], flags: { only: 'banner' }, cwd: dir }), /Unknown role/);
});
