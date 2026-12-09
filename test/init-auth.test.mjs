import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { removeRetiredSkills, installSkills, installCli, installSkillsInteractive, skillsInstalled, shellArg, copyEnvExample, copyGuides, createResultFolders } from '../src/commands/init.mjs';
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

test('init auto-detects agent folders and supports lists and all', () => {
  const d = tmp();
  fs.mkdirSync(path.join(d, '.cursor'));
  installSkills(d);
  assert.ok(fs.existsSync(path.join(d, '.cursor/skills/cirg-setup/SKILL.md')));
  assert.ok(!fs.existsSync(path.join(d, '.claude/skills')));
  const e = tmp();
  installSkills(e);
  assert.ok(fs.existsSync(path.join(e, '.claude/skills/cirg-setup/SKILL.md')));
  assert.ok(!fs.existsSync(path.join(e, '.agents')));
  const h = tmp();
  fs.mkdirSync(path.join(h, '.github/skills'), { recursive: true });
  installSkills(h);
  assert.ok(fs.existsSync(path.join(h, '.github/skills/cirg-setup/SKILL.md')));
  const f = tmp();
  installSkills(f, 'claude,gemini');
  assert.ok(fs.existsSync(path.join(f, '.gemini/skills/cirg-setup/SKILL.md')));
  const g = tmp();
  installSkills(g, 'all');
  for (const t of ['.github/skills', '.windsurf/skills', '.opencode/skills']) assert.ok(fs.existsSync(path.join(g, t, 'cirg-setup/SKILL.md')));
});

test('init rejects unknown agent', () => {
  assert.throws(() => installSkills(tmp(), 'nope'), /Unknown --agent/);
});

test('describeServices lists fields and connected state, never values', () => {
  const out = describeServices(['wp', 'ahrefs'], { AHREFS_API_KEY: 'k', WP_USER: 'u' });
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
  const own = /^(NOTION|AHREFS|WP)_/;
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

test('auth --from-env --no-verify saves, exits 0 and prints no value', async () => {
  const d = tmp();
  const r = await runAuth(['wp'], { 'from-env': true, 'no-verify': true }, { WP_USER: 'user-value-xyz', WP_APP_PASSWORD: 's3cret-value' }, d);
  assert.equal(r.code, 0);
  assert.match(r.out, /WordPress saved/);
  assert.ok(!r.out.includes('s3cret-value') && !r.out.includes('user-value-xyz'));
  assert.match(fs.readFileSync(path.join(d, '.env'), 'utf8'), /WP_APP_PASSWORD=s3cret-value/);
});

test('auth --from-env exits 1 and saves nothing when a field is missing or nothing is given', async () => {
  const d = tmp();
  const partial = await runAuth(['wp'], { 'from-env': true, 'no-verify': true }, { WP_USER: 'me' }, d);
  assert.equal(partial.code, 1);
  assert.match(partial.out, /Missing: WP_APP_PASSWORD/);
  const none = await runAuth(['wp'], { 'from-env': true, 'no-verify': true }, {}, d);
  assert.equal(none.code, 1);
  assert.ok(!fs.existsSync(path.join(d, '.env')));
});

test('auth --describe prints field names and connected state, never a value', async () => {
  const r = await runAuth(['wp'], { describe: true }, { WP_USER: 'user-value-xyz', WP_APP_PASSWORD: 'hidden-value' }, tmp());
  assert.equal(r.code, 0);
  assert.equal(JSON.parse(r.out).services[0].connected, true);
  assert.ok(!r.out.includes('hidden-value') && !r.out.includes('user-value-xyz'));
});

test('auth --from-file saves the values, deletes the file and prints no value', async () => {
  const d = tmp();
  const f = path.join(d, '.cirg-auth.json');
  fs.writeFileSync(f, JSON.stringify({ WP_USER: 'user-value-xyz', WP_APP_PASSWORD: 's3cret-value' }));
  const r = await runAuth([], { 'from-file': '.cirg-auth.json', 'no-verify': true }, {}, d);
  assert.equal(r.code, 0);
  assert.match(r.out, /WordPress saved/);
  assert.ok(!r.out.includes('s3cret-value'));
  assert.ok(!fs.existsSync(f), 'the values file is deleted');
  assert.match(fs.readFileSync(path.join(d, '.env'), 'utf8'), /WP_APP_PASSWORD=s3cret-value/);
});

test('auth --from-file with an unreadable file or non-object JSON exits 1, saves nothing and removes the file', async () => {
  for (const body of ['not json', 'null', '[]', '{"WP_USER": 123}']) {
    const d = tmp();
    const f = path.join(d, '.cirg-auth.json');
    fs.writeFileSync(f, body);
    const r = await runAuth([], { 'from-file': '.cirg-auth.json', 'no-verify': true }, {}, d);
    assert.equal(r.code, 1, body);
    assert.match(r.out, /Could not read the values file/);
    assert.ok(!fs.existsSync(path.join(d, '.env')));
    assert.ok(!fs.existsSync(f));
  }
});

test('auth --from-file refuses any file but .cirg-auth.json and leaves it alone', async () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, '.env'), 'WP_USER=keep\n');
  const r = await runAuth([], { 'from-file': '.env', 'no-verify': true }, {}, d);
  assert.equal(r.code, 1);
  assert.equal(fs.readFileSync(path.join(d, '.env'), 'utf8'), 'WP_USER=keep\n');
});

test('auth without flags prints the usage and exits 1', async () => {
  const r = await runAuth([], {}, {}, tmp());
  assert.equal(r.code, 1);
  assert.match(r.out, /--from-file/);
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

test('interactive install: pinned args, quoted path on Windows, lock cleanup, failure and cancel detection', () => {
  const d = tmp();
  let call;
  const spawn = (cmd, args, opts) => { call = { cmd, args, opts }; fs.writeFileSync(path.join(opts.cwd, 'skills-lock.json'), '{}'); return { status: 0 }; };
  assert.equal(installSkillsInteractive(d, { spawn, platform: 'win32' }), true);
  assert.match(call.args[1], /^skills@\d+\.\d+\.\d+$/);
  assert.match(call.args[3], /^".*"$/);
  assert.equal(call.opts.shell, true);
  assert.ok(!fs.existsSync(path.join(d, 'skills-lock.json')), 'lock created by the run is removed');
  assert.equal(installSkillsInteractive(tmp(), { spawn: () => ({ status: 1 }) }), false);
  assert.equal(shellArg('/a b', 'darwin'), '/a b');
  assert.equal(skillsInstalled(tmp()), false);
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

test('init makes results/<skill>/README.md for each output skill and never overwrites one', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-res-'));
  const made = createResultFolders(dir);
  assert.deepEqual(made.sort(), ['results/drafts/', 'results/images/', 'results/keywords/', 'results/videos/']);
  for (const f of ['keywords', 'drafts', 'images', 'videos']) assert.ok(fs.readFileSync(path.join(dir, 'results', f, 'README.md'), 'utf8').length > 50, f);
  fs.writeFileSync(path.join(dir, 'results/images/README.md'), 'mine');
  fs.writeFileSync(path.join(dir, 'results/images/keep.txt'), 'x');
  assert.deepEqual(createResultFolders(dir), []);
  assert.equal(fs.readFileSync(path.join(dir, 'results/images/README.md'), 'utf8'), 'mine');
  assert.ok(fs.existsSync(path.join(dir, 'results/images/keep.txt')));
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
  for (const dir of ['.claude/skills', '.agents/skills']) {
    fs.mkdirSync(path.join(d, dir, 'cirg-recipe-draft'), { recursive: true });
    fs.writeFileSync(path.join(d, dir, 'cirg-recipe-draft/SKILL.md'), 'old');
  }
  installSkills(d, 'claude');
  assert.ok(!fs.existsSync(path.join(d, '.claude/skills/cirg-recipe-draft')));
  assert.ok(fs.existsSync(path.join(d, '.claude/skills/cirg-create-recipe-draft/SKILL.md')));
  assert.ok(fs.existsSync(path.join(d, '.agents/skills/cirg-recipe-draft')), 'only the chosen agent is touched by installSkills');
  removeRetiredSkills(d);
  assert.ok(!fs.existsSync(path.join(d, '.agents/skills/cirg-recipe-draft')));
});
