import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { installSkills, installCli, installSkillsInteractive, skillsInstalled, shellArg, copyEnvExample, copyGuides, createResultFolders } from '../src/commands/init.mjs';
import { formServer, renderForm } from '../src/commands/auth.mjs';
import { SERVICES } from '../src/services.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));

test('init copies skills to .claude/skills', () => {
  const d = tmp();
  const { names } = installSkills(d, 'claude');
  assert.ok(names.includes('cirg-keyword-research'));
  assert.ok(fs.existsSync(path.join(d, '.claude/skills/cirg-recipe-draft/SKILL.md')));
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

test('form renders secret fields as password and escapes html', () => {
  const html = renderForm(SERVICES.wp, { prefill: { WP_USER: '"><script>' }, error: '<b>' });
  assert.match(html, /name="WP_APP_PASSWORD" type="password"/);
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<b>'));
});

test('form server saves to .env, rejects wrong token and host, and closes', async () => {
  const d = tmp();
  const logs = [];
  const orig = console.log; console.log = (m) => logs.push(m);
  const done = formServer(SERVICES.dataforseo, d, { verify: false, timeoutMs: 5000, open: false });
  await new Promise((r) => setTimeout(r, 100));
  console.log = orig;
  const url = logs.join('\n').match(/http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]+/)[0];
  const origin = new URL(url).origin;
  assert.equal((await fetch(origin + '/wrong')).status, 404);
  const evilStatus = await new Promise((resolve) => {
    const u = new URL(url);
    http.get({ host: '127.0.0.1', port: u.port, path: u.pathname, headers: { host: 'evil.test' } }, (r) => { r.resume(); resolve(r.statusCode); });
  });
  assert.equal(evilStatus, 404, 'wrong Host header (DNS rebinding) must be refused');
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin }, body: 'DATAFORSEO_LOGIN=a%40b.c&DATAFORSEO_PASSWORD=s3cret' });
  assert.equal(res.status, 200);
  await done;
  const text = fs.readFileSync(path.join(d, '.env'), 'utf8');
  assert.match(text, /DATAFORSEO_LOGIN=a@b\.c/);
  assert.match(text, /DATAFORSEO_PASSWORD=s3cret/);
  assert.match(fs.readFileSync(path.join(d, '.gitignore'), 'utf8'), /\.env/);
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
  assert.deepEqual(calls[0].slice(0, 2), ['npm', ['install', '--save-dev', '--no-audit', '--no-fund', 'SPEC']]);
  assert.equal(calls[0][2], d);
});

test('installCli reports a failed npm install and keeps an existing package.json', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'package.json'), '{"name":"mine"}');
  assert.equal(installCli(d, { spec: 'X', spawn: () => ({ status: 1 }) }).ok, false);
  assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')).name, 'mine');
});

test('only cirg skills ship: no third-party skills in skills/ or the install', () => {
  const root = new URL('../skills', import.meta.url).pathname;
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
  for (const f of ['START-HERE', 'RECIPE-INPUT', 'PHOTO-GUIDE', 'PUBLISH-CHECKLIST', 'TROUBLESHOOTING']) assert.ok(fs.existsSync(path.join(d, 'guides', `${f}.md`)), f);
  fs.writeFileSync(path.join(d, 'guides/START-HERE.md'), 'edited');
  copyGuides(d);
  assert.notEqual(fs.readFileSync(path.join(d, 'guides/START-HERE.md'), 'utf8'), 'edited');
});

test('PHOTO-GUIDE image sizes match skills/cirg-image-edit/references/formats.md', () => {
  const root = new URL('..', import.meta.url).pathname;
  const formats = fs.readFileSync(path.join(root, 'skills/cirg-image-edit/references/formats.md'), 'utf8');
  const guide = fs.readFileSync(path.join(root, 'guides/PHOTO-GUIDE.md'), 'utf8');
  const rows = [...formats.matchAll(/^\| ([a-z-]+) \| (\d+x\d+) \|/gm)];
  assert.equal(rows.length, 8);
  for (const [, role, size] of rows) assert.ok(guide.includes(`| ${role} | ${size} |`), `${role} ${size}`);
});

test('init makes results/<skill>/README.md for each output skill and never overwrites one', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-res-'));
  const made = createResultFolders(dir);
  assert.deepEqual(made.sort(), ['results/drafts/', 'results/images/', 'results/keywords/']);
  for (const f of ['keywords', 'drafts', 'images']) assert.ok(fs.readFileSync(path.join(dir, 'results', f, 'README.md'), 'utf8').length > 50, f);
  fs.writeFileSync(path.join(dir, 'results/images/README.md'), 'mine');
  fs.writeFileSync(path.join(dir, 'results/images/keep.txt'), 'x');
  assert.deepEqual(createResultFolders(dir), []);
  assert.equal(fs.readFileSync(path.join(dir, 'results/images/README.md'), 'utf8'), 'mine');
  assert.ok(fs.existsSync(path.join(dir, 'results/images/keep.txt')));
});
