import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { removeOldSkillCopies, resolveAgents, installSkills, installCli, skillsInstalled, copyEnvExample, copyGuides, createWorkFolders, OUTPUT_SKILLS } from '../src/commands/init.mjs';
import auth, { describeServices, authFromEnv } from '../src/commands/auth.mjs';
import { SERVICES } from '../src/services.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));

test('init copies skills to .claude/skills', () => {
  const d = tmp();
  const { names } = installSkills(d, 'claude');
  assert.ok(names.includes('cirg-keyword-research'));
  assert.ok(fs.existsSync(path.join(d, '.claude/skills/cirg-create-recipe-draft/SKILL.md')));
  assert.ok(fs.existsSync(path.join(d, '.claude/skills/cirg-image-edit/assets/fonts/Lovelo-Black.otf')));
});

test('init installs the full-video skill with the other skills, in the platform folder', () => {
  const d = tmp();
  const { names } = installSkills(d, 'claude');
  assert.ok(names.includes('cirg-create-full-videos'));
  assert.ok(fs.existsSync(path.join(d, '.claude/skills/cirg-create-full-videos/SKILL.md')));
  const skill = fs.readFileSync(path.join(d, '.claude/skills/cirg-create-full-videos/SKILL.md'), 'utf8');
  assert.match(skill, /^---\r?\nname: cirg-create-full-videos\r?\n/);
  assert.ok(OUTPUT_SKILLS.includes('cirg-create-full-videos'));
  assert.ok(fs.existsSync(path.join(fileURLToPath(new URL('../skills/cirg-create-full-videos/output-README.md', import.meta.url)))), 'its output folder is explained');
});

test('init writes skills only into the folder the chosen platform reads (ADR 0033)', () => {
  const cases = { claude: ['.claude/skills'], codex: ['.agents/skills'], cursor: ['.agents/skills'], gemini: ['.agents/skills'], copilot: ['.agents/skills'], windsurf: ['.agents/skills'], opencode: ['.agents/skills'], amp: ['.agents/skills'], other: ['.agents/skills'] };
  for (const [agent, expected] of Object.entries(cases)) {
    const d = tmp();
    const { targets } = installSkills(d, agent);
    assert.deepEqual(targets, expected, agent);
    for (const t of ['.agents/skills', '.claude/skills', '.cursor/skills', '.gemini/skills', '.github/skills', '.windsurf/skills', '.opencode/skills']) {
      assert.equal(fs.existsSync(path.join(d, t, 'cirg-setup/SKILL.md')), expected.includes(t), `${agent}: ${t}`);
    }
  }
});

test('several platforms: each skill folder is written once', () => {
  const d = tmp();
  assert.deepEqual(installSkills(d, 'claude,codex,cursor').targets, ['.agents/skills', '.claude/skills']);
  assert.deepEqual(installSkills(tmp(), 'codex,cursor,amp').targets, ['.agents/skills']);
});

test('no platform and no markers: stops with the list of choices and writes nothing', () => {
  const d = tmp();
  assert.throws(() => installSkills(d, 'auto'), /Which AI coding tool.*Claude Code.*Codex.*Cursor.*Gemini.*Copilot.*Windsurf.*OpenCode.*Amp.*other/s);
  assert.deepEqual(fs.readdirSync(d), []);
});

test('--agent takes real agent names and aliases; auto detects the agents already set up', () => {
  assert.deepEqual(resolveAgents(tmp(), 'Codex, cursor'), ['codex', 'cursor']);
  assert.deepEqual(resolveAgents(tmp(), 'agents,claude-code,vscode,devin'), ['codex', 'claude', 'copilot', 'windsurf']);
  assert.deepEqual(resolveAgents(tmp(), 'codex,agents'), ['codex'], 'duplicates collapse');
  assert.ok(resolveAgents(tmp(), 'all').includes('amp'));
  assert.throws(() => resolveAgents(tmp()), /Which AI coding tool/, 'nothing found: no silent Claude default');
  assert.deepEqual(resolveAgents(tmp(), 'other'), ['other']);
  const d = tmp();
  fs.mkdirSync(path.join(d, '.cursor'));
  fs.mkdirSync(path.join(d, '.codex'));
  assert.deepEqual(resolveAgents(d), ['codex', 'cursor']);
  installSkills(d, 'claude');
  assert.deepEqual(resolveAgents(d), ['codex', 'cursor'], 'the .claude and .agents folders init makes do not count as agents');
});

test('init removes our skills from the old per-agent folders and keeps the user\'s own skills', () => {
  const d = tmp();
  for (const dir of ['.cursor/skills', '.gemini/skills']) {
    fs.mkdirSync(path.join(d, dir, 'cirg-setup'), { recursive: true });
    fs.writeFileSync(path.join(d, dir, 'cirg-setup/SKILL.md'), 'old');
  }
  fs.mkdirSync(path.join(d, '.cursor/skills/my-skill'), { recursive: true });
  const { removed } = installSkills(d, 'cursor');
  assert.deepEqual(removed, ['.cursor/skills', '.gemini/skills']);
  assert.ok(!fs.existsSync(path.join(d, '.cursor/skills/cirg-setup')));
  assert.ok(fs.existsSync(path.join(d, '.cursor/skills/my-skill')), 'not ours: kept');
  assert.ok(!fs.existsSync(path.join(d, '.gemini/skills')), 'empty folder removed');
  assert.deepEqual(removeOldSkillCopies(d, ['cirg-setup']), [], 'nothing left to remove');
});

test('init rejects unknown agent', () => {
  assert.throws(() => installSkills(tmp(), 'nope'), /Unknown --agent/);
});

test('describeServices lists fields and connected state, never values', () => {
  const out = describeServices(['wp', 'ahrefs'], { AHREFS_MCP_KEY: 'k', WP_USER: 'u' });
  assert.deepEqual(out.map((s) => [s.name, s.connected]), [['wp', false], ['ahrefs', true]]);
  const wp = out[0].fields.find((f) => f.key === 'WP_APP_PASSWORD');
  assert.equal(wp.secret, true);
  assert.ok(!JSON.stringify(out).includes('"k"'));
});

const fakeServices = (verify) => ({ fake: { label: 'Fake', fields: [{ key: 'FAKE_USER', label: 'u', secret: false, help: 'h' }, { key: 'FAKE_KEY', label: 'k', secret: true, help: 'h' }], verify } });

test('authFromEnv verifies and writes the values it is given, and skips a service with none', async () => {
  const d = tmp();
  const services = fakeServices(async (env) => (env.FAKE_KEY === 'good' ? { ok: true } : { ok: false, reason: 'Bad key.' }));
  const r = await authFromEnv(['fake'], d, { FAKE_USER: 'me', FAKE_KEY: 'good' }, { services });
  assert.deepEqual(r.saved, ['fake']);
  assert.match(fs.readFileSync(path.join(d, '.env'), 'utf8'), /FAKE_KEY=good/);
  assert.match(fs.readFileSync(path.join(d, '.gitignore'), 'utf8'), /\.env/);
  assert.deepEqual((await authFromEnv(['fake'], tmp(), {}, { services })).skipped, ['fake']);
});

test('authFromEnv: a rejected value saves nothing and keeps the old one', async () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, '.env'), 'FAKE_USER=me\nFAKE_KEY=old\n');
  const services = fakeServices(async (env) => (env.FAKE_KEY === 'good' ? { ok: true } : { ok: false, reason: 'Bad key.' }));
  const r = await authFromEnv(['fake'], d, { FAKE_KEY: 'nope' }, { services });
  assert.deepEqual(r.failed, ['fake']);
  assert.equal(r.reasons.fake, 'Bad key.');
  assert.match(fs.readFileSync(path.join(d, '.env'), 'utf8'), /FAKE_KEY=old/);
});

test('authFromEnv: a partial change fills the gap from .env, and a still-missing field fails', async () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, '.env'), 'FAKE_USER=me\n');
  const services = fakeServices(async () => ({ ok: true }));
  assert.deepEqual((await authFromEnv(['fake'], d, { FAKE_KEY: 'good' }, { services })).saved, ['fake']);
  const e = tmp();
  const r = await authFromEnv(['fake'], e, { FAKE_KEY: 'good' }, { services });
  assert.deepEqual(r.failed, ['fake']);
  assert.match(r.reasons.fake, /FAKE_USER/);
  assert.ok(!fs.existsSync(path.join(e, '.env')));
});

// Run the auth command with a stubbed environment and capture what it prints.
async function runAuth(args, flags, env, cwd) {
  const own = /^(NOTION|AHREFS|WP|ELEVENLABS)_/;
  const keep = Object.fromEntries(Object.entries(process.env).filter(([k]) => own.test(k)));
  for (const k of Object.keys(keep)) delete process.env[k];
  Object.assign(process.env, env);
  const lines = [];
  const orig = console.log;
  console.log = (...a) => lines.push(a.join(' '));
  try {
    return { code: await auth({ args, flags, cwd }), out: lines.join('\n') };
  } finally {
    console.log = orig;
    for (const k of Object.keys(env)) delete process.env[k];
    Object.assign(process.env, keep);
  }
}

test('auth without flags prints the usage and exits 1', async () => {
  const r = await runAuth([], {}, {}, tmp());
  assert.equal(r.code, 1);
  assert.match(r.out, /--paste/);
});

test('installCli skips the package folder itself', () => {
  const pkg = path.resolve(import.meta.dirname, '..');
  assert.deepEqual(installCli(pkg, { spawn: () => assert.fail('must not run npm') }), { skipped: true });
});

test('installCli creates package.json and runs npm install --save-dev with the spec', () => {
  const d = tmp();
  const calls = [];
  const r = installCli(d, { spec: 'SPEC', spawn: (cmd, args, o) => (calls.push([cmd, args, o.cwd]), { status: 0 }) });
  assert.equal(r.ok, true);
  assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')).private, true);
  assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')).scripts['cirg:auth'], 'cirg auth');
  assert.deepEqual(calls[0].slice(0, 2), ['npm', ['install', '--save-dev', '--no-audit', '--no-fund', 'SPEC']]);
  assert.equal(calls[0][2], d);
});

test('installCli reports a failed npm install and keeps an existing package.json', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'package.json'), '{"name":"mine"}');
  assert.equal(installCli(d, { spec: 'X', spawn: () => ({ status: 1 }) }).ok, false);
  assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')).name, 'mine');
  assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')).scripts['cirg:auth'], 'cirg auth');
  fs.writeFileSync(path.join(d, 'package.json'), '{"scripts":{"cirg:auth":"mine"}}');
  installCli(d, { spec: 'X', spawn: () => ({ status: 0 }) });
  assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')).scripts['cirg:auth'], 'mine', 'existing cirg:auth script is kept');
});

test('only cirg skills ship: no third-party skills in skills/ or the install', () => {
  const root = fileURLToPath(new URL('../skills', import.meta.url));
  const names = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  assert.ok(names.length > 0 && names.every((n) => n.startsWith('cirg-')), `unexpected skills: ${names}`);
  const d = tmp();
  const { names: installed } = installSkills(d, 'all');
  assert.deepEqual(installed.sort(), names.sort());
});

test('skillsInstalled sees the skills in an agent folder', () => {
  const d = tmp();
  assert.equal(skillsInstalled(d), false);
  installSkills(d, 'cursor');
  assert.equal(skillsInstalled(d), true);
});

test('init copies .env.example into the work folder once and never overwrites it', () => {
  const d = tmp();
  assert.equal(copyEnvExample(d), true);
  assert.match(fs.readFileSync(path.join(d, '.env.example'), 'utf8'), /NOTION_TOKEN=/);
  fs.writeFileSync(path.join(d, '.env.example'), 'mine');
  assert.equal(copyEnvExample(d), false);
  assert.equal(fs.readFileSync(path.join(d, '.env.example'), 'utf8'), 'mine');
});

test('init copies guides into the work folder and refreshes them each run', () => {
  const d = tmp();
  assert.equal(copyGuides(d), true);
  for (const f of ['START-HERE', 'KEYWORD-RESEARCH', 'RECIPE-INPUT', 'PHOTO-GUIDE', 'PUBLISH-CHECKLIST', 'TROUBLESHOOTING']) assert.ok(fs.existsSync(path.join(d, 'guides', `${f}.md`)), f);
  assert.ok(!fs.existsSync(path.join(d, 'guides', 'AGENT-SETUP.md')), 'agent guide is not copied');
  fs.writeFileSync(path.join(d, 'guides/START-HERE.md'), 'edited');
  copyGuides(d);
  assert.notEqual(fs.readFileSync(path.join(d, 'guides/START-HERE.md'), 'utf8'), 'edited');
});

test('PHOTO-GUIDE image sizes match skills/cirg-image-edit/references/formats.md', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const formats = fs.readFileSync(path.join(root, 'skills/cirg-image-edit/references/formats.md'), 'utf8');
  const guide = fs.readFileSync(path.join(root, 'guides/PHOTO-GUIDE.md'), 'utf8');
  const rows = [...formats.matchAll(/^\| ([a-z-]+) \| (\d+x\d+) \|/gm)];
  assert.equal(rows.length, 8);
  for (const [, role, size] of rows) assert.ok(guide.includes(`| ${role} | ${size} |`), `${role} ${size}`);
});

test('init makes footage/, projects/ and output/ with READMEs and never overwrites one', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-work-'));
  const made = createWorkFolders(dir);
  assert.deepEqual(made, ['footage/', 'output/']);
  assert.ok(fs.statSync(path.join(dir, 'projects')).isDirectory());
  assert.match(fs.readFileSync(path.join(dir, 'footage', 'README.md'), 'utf8'), /only read/);
  const out = fs.readFileSync(path.join(dir, 'output', 'README.md'), 'utf8');
  for (const h of ['## Keyword research', '## Recipe drafts', '## Recipe images', '## Recipe videos']) assert.ok(out.includes(h), h);
  assert.equal(out.includes('results/'), false);
  fs.writeFileSync(path.join(dir, 'output', 'README.md'), 'mine');
  assert.deepEqual(createWorkFolders(dir), []);
  assert.equal(fs.readFileSync(path.join(dir, 'output', 'README.md'), 'utf8'), 'mine');
  assert.equal(fs.existsSync(path.join(dir, 'results')), false);
});

test('installCli: invalid package.json gives a clear failure and keeps the file; indentation is preserved', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'package.json'), '{"a":1,}');
  const orig = console.error; console.error = () => {};
  const r = installCli(d, { spec: 'X', spawn: () => assert.fail('must not run npm') });
  console.error = orig;
  assert.equal(r.ok, false);
  assert.equal(fs.readFileSync(path.join(d, 'package.json'), 'utf8'), '{"a":1,}');
  const e = tmp();
  fs.writeFileSync(path.join(e, 'package.json'), '{\n\t"name": "mine"\n}\n');
  installCli(e, { spec: 'X', spawn: () => ({ status: 0 }) });
  assert.match(fs.readFileSync(path.join(e, 'package.json'), 'utf8'), /\n\t"name": "mine"/);
});

test('an upgrade removes the old cirg-recipe-draft folder in every agent folder', () => {
  const d = tmp();
  for (const dir of ['.claude/skills', '.agents/skills', '.windsurf/skills']) {
    fs.mkdirSync(path.join(d, dir, 'cirg-recipe-draft'), { recursive: true });
    fs.writeFileSync(path.join(d, dir, 'cirg-recipe-draft/SKILL.md'), 'old');
  }
  installSkills(d, 'claude');
  assert.ok(!fs.existsSync(path.join(d, '.claude/skills/cirg-recipe-draft')));
  assert.ok(fs.existsSync(path.join(d, '.claude/skills/cirg-create-recipe-draft/SKILL.md')));
  assert.ok(!fs.existsSync(path.join(d, '.agents/skills/cirg-recipe-draft')));
  assert.ok(!fs.existsSync(path.join(d, '.windsurf/skills/cirg-recipe-draft')));
});

test('re-running init with another platform removes our skills from the folder it does not use, never the editor\'s own', () => {
  const d = tmp();
  installSkills(d, 'claude');
  fs.mkdirSync(path.join(d, '.claude/skills/my-skill'), { recursive: true });
  fs.writeFileSync(path.join(d, '.claude/skills/my-skill/SKILL.md'), 'mine');
  const { targets, removed } = installSkills(d, 'codex');
  assert.deepEqual(targets, ['.agents/skills']);
  assert.deepEqual(removed, ['.claude/skills']);
  assert.ok(fs.existsSync(path.join(d, '.agents/skills/cirg-setup/SKILL.md')));
  assert.ok(!fs.existsSync(path.join(d, '.claude/skills/cirg-setup')), 'ours removed');
  assert.ok(fs.existsSync(path.join(d, '.claude/skills/my-skill/SKILL.md')), "the editor's own skill stays");
  // And back again: the folder left with only our skills is removed whole.
  installSkills(d, 'claude');
  fs.rmSync(path.join(d, '.claude/skills/my-skill'), { recursive: true });
  installSkills(d, 'cursor');
  assert.ok(!fs.existsSync(path.join(d, '.claude/skills')));
  // Both platforms chosen: both folders stay.
  const both = installSkills(d, 'claude,cursor');
  assert.deepEqual(both.removed, []);
  assert.ok(fs.existsSync(path.join(d, '.claude/skills/cirg-setup')) && fs.existsSync(path.join(d, '.agents/skills/cirg-setup')));
});
