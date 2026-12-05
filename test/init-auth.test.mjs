import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { installSkills, installCli } from '../src/commands/init.mjs';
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
