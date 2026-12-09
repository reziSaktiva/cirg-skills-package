import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { removeRetiredSkills, installSkills, installCli, installSkillsInteractive, skillsInstalled, shellArg, copyEnvExample, copyGuides, createResultFolders } from '../src/commands/init.mjs';
import { formServer, renderForm, neededServices } from '../src/commands/auth.mjs';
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

test('form renders secret fields as password and escapes html', () => {
  const html = renderForm(['wp'], { prefill: { WP_USER: '"><script>' }, errors: { wp: '<b>' } });
  assert.match(html, /name="WP_APP_PASSWORD" type="password"/);
  assert.ok(!html.includes('<script>'));
  assert.match(html, /&lt;b&gt;/);
});

test('form shows a Save all button only when several services are listed', () => {
  assert.ok(!renderForm(['wp']).includes('value="all"'));
  const html = renderForm(['notion', 'ahrefs', 'wp']);
  assert.match(html, /value="all"/);
  for (const n of ['notion', 'ahrefs', 'wp']) assert.match(html, new RegExp(`value="${n}"`));
});

test('neededServices: explicit names always, bulk only the ones not set yet', () => {
  const env = { AHREFS_API_KEY: 'a' };
  assert.deepEqual(neededServices(['notion', 'ahrefs', 'wp'], env, false), ['notion', 'wp']);
  assert.deepEqual(neededServices(['ahrefs'], env, true), ['ahrefs']);
  assert.deepEqual(neededServices(['ahrefs'], env, false), []);
});

// Start the form server and return its URL, origin and completion promise.
async function startForm(names, d, opts = {}) {
  const logs = [];
  const orig = console.log; console.log = (m) => logs.push(m);
  const done = formServer(names, d, { verify: false, timeoutMs: 5000, open: false, ...opts });
  await new Promise((r) => setTimeout(r, 100));
  console.log = orig;
  const url = logs.join('\n').match(/http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]+/)[0];
  return { url, origin: new URL(url).origin, done };
}
const post = (url, origin, body) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin }, body });

test('form server saves to .env, rejects wrong token and host, and closes', async () => {
  const d = tmp();
  const { url, origin, done } = await startForm(['ahrefs'], d);
  assert.equal((await fetch(origin + '/wrong')).status, 404);
  const evilStatus = await new Promise((resolve) => {
    const u = new URL(url);
    http.get({ host: '127.0.0.1', port: u.port, path: u.pathname, headers: { host: 'evil.test' } }, (r) => { r.resume(); resolve(r.statusCode); });
  });
  assert.equal(evilStatus, 404, 'wrong Host header (DNS rebinding) must be refused');
  const res = await post(url, origin, 'submit=ahrefs&AHREFS_API_KEY=s3cret');
  assert.equal(res.status, 200);
  assert.match(await res.text(), /window\.close/);
  const r = await done;
  assert.deepEqual(r.saved, ['ahrefs']);
  const text = fs.readFileSync(path.join(d, '.env'), 'utf8');
  assert.match(text, /AHREFS_API_KEY=s3cret/);
  assert.match(fs.readFileSync(path.join(d, '.gitignore'), 'utf8'), /\.env/);
  await assert.rejects(fetch(url), 'server must be closed after success');
});

test('bulk form: Save all saves the filled services, skips blank ones, and stays open until all needed are done', async () => {
  const d = tmp();
  const { url, origin, done } = await startForm(['notion', 'ahrefs', 'wp'], d, { explicit: false });
  const first = await post(url, origin, 'submit=all&NOTION_TOKEN=t&NOTION_KEYWORDS_DB=db&AHREFS_API_KEY=&WP_USER=&WP_APP_PASSWORD=');
  assert.equal(first.status, 200);
  assert.ok(!(await first.text()).includes('window.close'), 'still waiting for the other services');
  assert.match(fs.readFileSync(path.join(d, '.env'), 'utf8'), /NOTION_TOKEN=t/);
  assert.equal((await post(url, origin, 'submit=ahrefs&AHREFS_API_KEY=k')).status, 200);
  const last = await post(url, origin, 'submit=wp&WP_USER=u&WP_APP_PASSWORD=a+b');
  assert.match(await last.text(), /window\.close/);
  const r = await done;
  assert.deepEqual(r.saved.sort(), ['ahrefs', 'notion', 'wp']);
  assert.deepEqual(r.pending, []);
});

test('form: a service that fails verification saves nothing and keeps the form open', async () => {
  const d = tmp();
  const services = { fake: { label: 'Fake', fields: [{ key: 'FAKE_KEY', label: 'k', secret: true, help: 'h' }], verify: async (env) => (env.FAKE_KEY === 'good' ? { ok: true } : { ok: false, reason: 'Bad key.' }) } };
  const { url, origin, done } = await startForm(['fake'], d, { verify: true, services });
  const bad = await post(url, origin, 'submit=fake&FAKE_KEY=nope');
  assert.equal(bad.status, 400);
  assert.match(await bad.text(), /Bad key\./);
  assert.ok(!fs.existsSync(path.join(d, '.env')));
  await post(url, origin, 'submit=fake&FAKE_KEY=good');
  assert.deepEqual((await done).saved, ['fake']);
});

test('form: Enter (default button) saves all, an untouched saved service is not re-verified, a failed re-save is not "done"', async () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, '.env'), 'OLD_KEY=old\nOLD_NAME=n\n');
  let calls = 0;
  const services = {
    old: { label: 'Old', fields: [{ key: 'OLD_NAME', label: 'n', secret: false, help: 'h' }, { key: 'OLD_KEY', label: 'k', secret: true, help: 'h' }], verify: async () => (calls++, { ok: false, reason: 'rejected' }) },
    fake: { label: 'Fake', fields: [{ key: 'FAKE_KEY', label: 'k', secret: true, help: 'h' }], verify: async (env) => (env.FAKE_KEY === 'good' ? { ok: true } : { ok: false, reason: 'Bad key.' }) },
  };
  assert.match(renderForm(['old', 'fake'], { services }), /<form[^>]*><button[^>]*value="all"/);
  const { url, origin, done } = await startForm(['old', 'fake'], d, { verify: true, services, explicit: false });
  assert.equal((await post(url, origin, 'submit=all&OLD_NAME=n&OLD_KEY=&FAKE_KEY=good')).status, 200);
  assert.equal(calls, 0, 'untouched saved service must not be verified');
  const r = await done;
  assert.deepEqual(r.failed, []);
});

test('form: a failed re-save of a connected service keeps the form open', async () => {
  const d = tmp();
  const services = { fake: { label: 'Fake', fields: [{ key: 'FAKE_KEY', label: 'k', secret: true, help: 'h' }], verify: async (env) => (env.FAKE_KEY === 'good' ? { ok: true } : { ok: false, reason: 'Bad key.' }) } };
  const { url, origin, done } = await startForm(['fake', 'x'], d, { verify: true, services: { ...services, x: { ...services.fake, label: 'X', fields: [{ key: 'X_KEY', label: 'k', secret: true, help: 'h' }], verify: async () => ({ ok: true }) } } });
  await post(url, origin, 'submit=fake&FAKE_KEY=good');
  assert.equal((await post(url, origin, 'submit=fake&FAKE_KEY=bad')).status, 400);
  await post(url, origin, 'submit=fake&FAKE_KEY=good');
  await post(url, origin, 'submit=x&X_KEY=1');
  assert.deepEqual((await done).pending, []);
});

test('form: Finish later closes the server and reports what is still pending', async () => {
  const d = tmp();
  const { url, origin, done } = await startForm(['notion', 'wp'], d);
  await post(url, origin, 'submit=finish');
  const r = await done;
  assert.deepEqual(r.pending.sort(), ['notion', 'wp']);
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
  for (const f of ['START-HERE', 'KEYWORD-RESEARCH', 'RECIPE-INPUT', 'PHOTO-GUIDE', 'PUBLISH-CHECKLIST', 'TROUBLESHOOTING']) assert.ok(fs.existsSync(path.join(d, 'guides', `${f}.md`)), f);
  assert.ok(!fs.existsSync(path.join(d, 'guides', 'AGENT-SETUP.md')), 'agent guide is not copied');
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
