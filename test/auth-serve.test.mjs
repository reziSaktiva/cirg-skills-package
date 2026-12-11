import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import { serveForm } from '../src/auth-serve.mjs';
import { PASTE_MARKER } from '../src/commands/auth.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));
const services = {
  fake: { label: 'Fake', fields: [{ key: 'FAKE_USER', label: 'u', secret: false, help: 'h' }, { key: 'FAKE_KEY', label: 'k', secret: true, help: 'h' }], verify: async (env) => (env.FAKE_KEY === 'good' ? { ok: true } : { ok: false, reason: 'nope' }) },
};
const body = (...l) => [PASTE_MARKER, ...l].join('\n') + '\n';

function start(opts = {}) {
  const cwd = tmp();
  const logs = [];
  let link;
  const done = serveForm(['fake'], cwd, { services, log: (m) => logs.push(m), onLink: (l) => { link = l; }, ...opts });
  done.catch(() => {});
  return new Promise((r) => setImmediate(function wait() { link ? r({ cwd, logs, link, done, origin: new URL(link).origin, token: new URL(link).pathname }) : setImmediate(wait); }));
}

// A raw request so the Host and Origin headers can be forged.
const req = (origin, { method = 'GET', url = '/', headers = {}, data } = {}) => new Promise((resolve, reject) => {
  const u = new URL(origin);
  const r = http.request({ host: u.hostname, port: u.port, method, path: url, headers }, (res) => {
    let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: b }));
  });
  r.on('error', reject);
  if (data !== undefined) r.write(data);
  r.end();
});

async function login(s) {
  const r = await req(s.origin, { url: s.token });
  const cookie = r.headers['set-cookie'][0].split(';')[0];
  return { r, cookie };
}

test('serve: link works once and becomes a session cookie; the form needs the cookie', async () => {
  const s = await start();
  assert.equal((await req(s.origin, { url: '/form' })).status, 404);
  const { r, cookie } = await login(s);
  assert.equal(r.status, 302);
  assert.match(r.headers['set-cookie'][0], /HttpOnly; SameSite=Strict/);
  assert.equal((await req(s.origin, { url: s.token })).status, 404);
  const f = await req(s.origin, { url: '/form', headers: { cookie } });
  assert.equal(f.status, 200);
  assert.match(f.body, /cirg-env v1/);
  assert.match(f.headers['content-security-policy'], /script-src 'nonce-/);
  assert.equal(f.headers['cache-control'], 'no-store');
  assert.ok(s.logs.includes('Form opened.'));
  await req(s.origin, { method: 'POST', url: '/save', headers: { cookie, origin: s.origin, 'content-type': 'text/plain' }, data: body('FAKE_USER=me', 'FAKE_KEY=good') });
  await s.done;
});

test('serve: a wrong Host, a missing or foreign Origin, a wrong type and an oversized body are refused', async () => {
  const s = await start();
  const { cookie } = await login(s);
  assert.equal((await req(s.origin, { url: '/form', headers: { cookie, host: 'evil.example' } })).status, 404);
  const post = (extra, data = body('FAKE_KEY=good')) => req(s.origin, { method: 'POST', url: '/save', headers: { cookie, 'content-type': 'text/plain', ...extra }, data });
  assert.equal((await post({})).status, 403);
  assert.equal((await post({ origin: 'http://evil.example' })).status, 403);
  assert.equal((await post({ origin: s.origin, 'content-type': 'application/json' })).status, 415);
  assert.equal((await post({ origin: s.origin }, 'x'.repeat(30000))).status, 413);
  assert.equal((await req(s.origin, { method: 'POST', url: '/save', headers: { origin: s.origin, 'content-type': 'text/plain' }, data: body('FAKE_KEY=good') })).status, 404); // no cookie
  assert.ok(!fs.existsSync(path.join(s.cwd, '.env')));
  await post({ origin: s.origin }, body('FAKE_USER=me', 'FAKE_KEY=good'));
  await s.done;
});

test('serve: Save writes .env, replies with names only, then the server stops', async () => {
  const s = await start();
  const { cookie } = await login(s);
  const r = await req(s.origin, { method: 'POST', url: '/save', headers: { cookie, origin: s.origin, 'content-type': 'text/plain' }, data: body('FAKE_USER=me', 'FAKE_KEY=sekret') });
  assert.equal(r.status, 200);
  assert.deepEqual(JSON.parse(r.body), { saved: ['Fake'], failed: [], done: true });
  assert.ok(!r.body.includes('sekret'));
  const out = await s.done;
  assert.deepEqual(out.saved, ['fake']);
  assert.ok(!JSON.stringify(out).includes('sekret'));
  assert.match(fs.readFileSync(path.join(s.cwd, '.env'), 'utf8'), /FAKE_KEY=sekret/);
  // Windows has no Unix file permissions, so it always reports 0o666.
  if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(s.cwd, '.env')).mode & 0o777, 0o600);
  assert.ok(!s.logs.join('\n').includes('sekret'));
  await assert.rejects(req(s.origin, { url: '/form' }));
});

test('serve: with verify a rejected key keeps the form open and saves nothing; a good retry finishes', async () => {
  const s = await start({ verify: true });
  const { cookie } = await login(s);
  const post = (k) => req(s.origin, { method: 'POST', url: '/save', headers: { cookie, origin: s.origin, 'content-type': 'text/plain' }, data: body('FAKE_USER=me', `FAKE_KEY=${k}`) });
  const bad = JSON.parse((await post('wrong')).body);
  assert.deepEqual(bad, { saved: [], failed: [{ label: 'Fake', reason: 'nope' }], done: false });
  assert.ok(!fs.existsSync(path.join(s.cwd, '.env')));
  assert.equal(JSON.parse((await post('good')).body).done, true);
  await s.done;
});

test('serve: text without the marker is refused; too many attempts and the timeout end it', async () => {
  const s = await start();
  const { cookie } = await login(s);
  const r = await req(s.origin, { method: 'POST', url: '/save', headers: { cookie, origin: s.origin, 'content-type': 'text/plain' }, data: 'FAKE_KEY=good' });
  assert.equal(r.status, 400);
  for (let i = 0; i < 30; i++) await req(s.origin, { method: 'POST', url: '/save', headers: { cookie, origin: s.origin, 'content-type': 'text/plain' }, data: 'x' });
  await assert.rejects(s.done, /Too many attempts/);
  const t = await start({ timeoutMs: 50 });
  await assert.rejects(t.done, /Timed out/);
});

test('serve: a server that cannot listen fails with a message that names the fallbacks', async () => {
  const real = net.Server.prototype.listen;
  net.Server.prototype.listen = function () { setImmediate(() => this.emit('error', Object.assign(new Error('blocked'), { code: 'EPERM' }))); return this; };
  try {
    await assert.rejects(serveForm(['fake'], tmp(), { services, log() {} }), /EPERM.*clipboard form \(--widget\)/);
  } finally { net.Server.prototype.listen = real; }
});
