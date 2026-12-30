// The roundup draft is its own job: offered at setup, installed and checked like the others, with its own log.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveJobs, servicesFor, writeChosen } from '../src/chosen.mjs';
import { doctor, format } from '../src/commands/doctor.mjs';
import { installSkills, createWorkFolders, createLogFolders, CIRG_SCRIPTS } from '../src/commands/init.mjs';
import { installAgentFiles } from '../src/agent-files.mjs';
import log from '../src/commands/log.mjs';

const SKILL = 'cirg-create-roundup-draft';
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));

test('roundup is its own job, apart from recipe drafts; Notion and WordPress are optional', () => {
  for (const name of ['roundup', 'roundups', 'roundup-draft']) assert.deepEqual(resolveJobs([name]), [SKILL]);
  assert.deepEqual(resolveJobs(['draft']), ['cirg-create-recipe-draft']);
  assert.deepEqual(servicesFor([SKILL]), ['notion', 'wp']);
  assert.deepEqual(servicesFor([SKILL], { optional: false }), []);
  assert.throws(() => resolveJobs(['cooking']), /roundup/);
});

test('init installs the skill, its script and output notes; the doctor finds the job READY with no keys once the articles are fetched', async () => {
  const d = tmp();
  installSkills(d, 'claude');
  installAgentFiles(d, ['claude']);
  fs.writeFileSync(path.join(d, '.gitignore'), '.env\n');
  createWorkFolders(d);
  createLogFolders(d);
  writeChosen(d, [SKILL]);
  assert.ok(fs.existsSync(path.join(d, '.claude/skills', SKILL, 'SKILL.md')));
  assert.equal(CIRG_SCRIPTS['cirg:roundup'], 'cirg roundup');
  assert.match(fs.readFileSync(path.join(d, 'output/README.md'), 'utf8'), /## Recipe roundups[\s\S]*recipe-list\.md[\s\S]*article-draft/);
  assert.ok(fs.existsSync(path.join(d, 'logs/draft-roundup/log.md')));
  const bare = await doctor({ cwd: d, offline: true, env: {} });
  assert.match(format(bare), /Reference articles are missing[\s\S]*cirg:references fetch/);
  fs.mkdirSync(path.join(d, 'reference', 'articles'), { recursive: true });
  fs.mkdirSync(path.join(d, 'reference', 'voice'));
  fs.writeFileSync(path.join(d, 'reference', 'articles', 'a.md'), '# A');
  fs.writeFileSync(path.join(d, 'reference', 'tags.md'), '- salmon (3)\n');
  const r = await doctor({ cwd: d, offline: true, env: {} });
  assert.equal(r.ready, true);
  assert.match(format(r), /✓ READY +Roundup draft/);
});

test('a roundup run is logged in its own table, so it never counts as a recipe article', async () => {
  const d = tmp();
  const print = console.log;
  console.log = () => {};
  try {
    await log({ args: ['add', 'draft-roundup'], flags: { title: 'Fish roundup', status: 'done', path: 'output/fish-recipes/recipe-list.md' }, cwd: d });
  } finally { console.log = print; }
  const text = fs.readFileSync(path.join(d, 'logs/draft-roundup/log.md'), 'utf8');
  assert.match(text, /^# Roundup draft log/);
  assert.match(text, /\| title \| date \| time \| status \| path results \| draft-roundup \| notes \|/);
  assert.match(text, /\| Fish roundup \|.*\| output\/fish-recipes\/recipe-list\.md \| not posted \|/);
  assert.ok(!fs.existsSync(path.join(d, 'logs/draft-recipe/log.md')));
});

test('a run that stopped before any file exists is logged as failed without a path; other statuses still need one', async () => {
  const d = tmp();
  const print = console.log;
  console.log = () => {};
  try {
    await log({ args: ['add', 'draft-roundup'], flags: { title: 'Seafood', status: 'failed', notes: 'No recipes.' }, cwd: d });
    await assert.rejects(() => log({ args: ['add', 'draft-roundup'], flags: { title: 'Seafood', status: 'done' }, cwd: d }), /Missing --path/);
  } finally { console.log = print; }
  assert.match(fs.readFileSync(path.join(d, 'logs/draft-roundup/log.md'), 'utf8'), /\| Seafood \|.*\| failed \|  \| not posted \| No recipes\. \|/);
});
