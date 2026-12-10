import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { formServer, renderForm, neededServices } from '../src/auth-form.mjs';
import { writeEnvVars } from '../src/env.mjs';
import auth from '../src/commands/auth.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));
const fake = (verify = async (env) => (env.FAKE_KEY === 'good' ? { ok: true } : { ok: false, reason: 'Bad key.' })) => ({
  fake: { label: 'Fake', fields: [{ key: 'FAKE_KEY', label: 'k', secret: true, help: 'h' }], verify },
});

// Start the form server; return its link, origin, completion promise and a helper that opens the session.
async function startForm(names, d, opts = {}) {
  const logs = [];
  const done = formServer(names, d, { verify: false, timeoutMs: 5000, open: false, log: (m) => logs.push(m), ...opts });
  await new Promise((r) => setTimeout(r, 100));
  const link = logs.join('\n').match(/http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]+/)[0];
  const origin = new URL(link).origin;
  let cookie;
  const openSession = async () => {
    const r = await fetch(link, { redirect: 'manual' });
    cookie = r.headers.get('set-cookie').split(';')[0];
    return r;
  };
  const post = (body, headers = {}) => fetch(origin + '/form', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin, cookie, ...headers }, body });
  return { logs, link, origin, done, openSession, post, get: () => fetch(origin + '/form', { headers: { cookie } }) };
}

test('the helper prints "Form opened." once, when the link first loads, and never a value', async () => {
  const d = tmp();
  const { logs, link, openSession, post, done } = await startForm(['ahrefs'], d);
  assert.ok(!logs.join('\n').includes('Form opened.'), 'not before anything loaded the link');
  await openSession();
  assert.equal(logs.filter((m) => m === 'Form opened.').length, 1);
  assert.equal((await fetch(link, { redirect: 'manual' })).status, 404);
  assert.equal(logs.filter((m) => m === 'Form opened.').length, 1, 'a second use of the link does not repeat it');
  await post('submit=ahrefs&AHREFS_API_KEY=secret-never-logged');
  await done;
  assert.ok(!logs.join('\n').includes('secret-never-logged'));
});

test('form renders secret fields as password, never refills them, and escapes html', () => {
  const html = renderForm(['wp'], { prefill: { WP_USER: '"><script>', WP_APP_PASSWORD: 'topsecret' }, env: { WP_APP_PASSWORD: 'topsecret' }, errors: { wp: '<b>' } });
  assert.match(html, /name="WP_APP_PASSWORD" type="password"/);
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('topsecret'), 'a secret value must never be rendered back');
  assert.match(html, /&lt;b&gt;/);
});

test('form has only two buttons, Save and Finish later, for one service or several', () => {
  for (const names of [['wp'], ['notion', 'ahrefs', 'wp']]) {
    const html = renderForm(names);
    assert.equal((html.match(/<button/g) ?? []).length, 3, 'two visible buttons plus the hidden Enter-key default');
    assert.equal((html.match(/<button[^>]*>[^<]+<\/button>/g) ?? []).length, 2);
    assert.match(html, />Save<\/button>/);
    assert.match(html, />Finish later<\/button>/);
    assert.ok(!/only<\/button>|Save all/.test(html));
  }
});

test('neededServices: explicit names always, bulk only the ones not set yet', () => {
  const env = { AHREFS_API_KEY: 'a' };
  assert.deepEqual(neededServices(['notion', 'ahrefs', 'wp'], env, false), ['notion', 'wp']);
  assert.deepEqual(neededServices(['ahrefs'], env, true), ['ahrefs']);
  assert.deepEqual(neededServices(['ahrefs'], env, false), []);
});

test('the link works once: it becomes a session cookie, the form needs that cookie, and a second use is refused', async () => {
  const d = tmp();
  const { link, origin, openSession, get, done } = await startForm(['ahrefs'], d);
  assert.equal((await fetch(origin + '/form')).status, 404, 'no cookie, no form');
  const first = await openSession();
  assert.equal(first.status, 302);
  assert.match(first.headers.get('set-cookie'), /HttpOnly/);
  assert.match(first.headers.get('set-cookie'), /SameSite=Strict/);
  assert.equal((await get()).status, 200);
  assert.equal((await fetch(link, { redirect: 'manual' })).status, 404, 'the link must stop working after first use');
  assert.equal((await fetch(origin + '/wrong')).status, 404);
  const forged = await fetch(origin + '/form', { headers: { cookie: 'cirg_session=nope' } });
  assert.equal(forged.status, 404);
  const post = (b) => fetch(origin + '/form', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin, cookie: first.headers.get('set-cookie').split(';')[0] }, body: b });
  await post('submit=finish');
  await done;
});

test('wrong Host (DNS rebinding) and missing or foreign Origin are refused', async () => {
  const d = tmp();
  const { link, origin, openSession, post, done } = await startForm(['ahrefs'], d);
  const u = new URL(link);
  const evil = await new Promise((resolve) => {
    http.get({ host: '127.0.0.1', port: u.port, path: u.pathname, headers: { host: 'evil.test' } }, (r) => { r.resume(); resolve(r.statusCode); });
  });
  assert.equal(evil, 404);
  await openSession();
  assert.equal((await post('submit=ahrefs&AHREFS_API_KEY=x', { origin: 'http://evil.test' })).status, 403);
  assert.equal((await post('submit=ahrefs&AHREFS_API_KEY=x', { origin: '' })).status, 403);
  assert.equal((await post('submit=ahrefs&AHREFS_API_KEY=x', { 'content-type': 'text/plain', origin })).status, 415);
  assert.ok(!fs.existsSync(path.join(d, '.env')), 'refused requests must save nothing');
  await post('submit=finish');
  await done;
});

test('responses carry no-store, no-referrer and a locked-down CSP', async () => {
  const d = tmp();
  const { openSession, get, post, done } = await startForm(['ahrefs'], d);
  await openSession();
  const r = await get();
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
  assert.match(r.headers.get('content-security-policy'), /default-src 'none'/);
  assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  await post('submit=finish');
  await done;
});

test('saving writes .env, never echoes the secret, closes the server, and ignores .env in git', async () => {
  const d = tmp();
  const { link, openSession, post, done } = await startForm(['ahrefs'], d);
  await openSession();
  const res = await post('submit=ahrefs&AHREFS_API_KEY=s3cret-value');
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /All connected/);
  assert.ok(!html.includes('s3cret-value'));
  assert.deepEqual((await done).saved, ['ahrefs']);
  assert.match(fs.readFileSync(path.join(d, '.env'), 'utf8'), /AHREFS_API_KEY=s3cret-value/);
  assert.match(fs.readFileSync(path.join(d, '.gitignore'), 'utf8'), /\.env/);
  await assert.rejects(fetch(link), 'server must be closed after success');
});

test('a rejected key saves nothing, is not echoed back, and keeps the form open for a retry', async () => {
  const d = tmp();
  const { openSession, post, done } = await startForm(['fake'], d, { verify: true, services: fake() });
  await openSession();
  const bad = await post('submit=fake&FAKE_KEY=nope-secret');
  assert.equal(bad.status, 400);
  const html = await bad.text();
  assert.match(html, /Bad key\./);
  assert.ok(!html.includes('nope-secret'), 'a rejected secret must not be echoed');
  assert.ok(!fs.existsSync(path.join(d, '.env')));
  await post('submit=fake&FAKE_KEY=good');
  assert.deepEqual((await done).saved, ['fake']);
});

test('bulk form: Save saves the filled services, skips blank ones, and stays open until all needed are done', async () => {
  const d = tmp();
  const { openSession, post, done } = await startForm(['notion', 'ahrefs', 'wp'], d, { explicit: false });
  await openSession();
  const first = await post('submit=all&NOTION_TOKEN=t&NOTION_KEYWORDS_DB=db&AHREFS_API_KEY=&WP_USER=&WP_APP_PASSWORD=');
  assert.equal(first.status, 200);
  assert.ok(!(await first.text()).includes('All connected'), 'still waiting for the other services');
  assert.match(fs.readFileSync(path.join(d, '.env'), 'utf8'), /NOTION_TOKEN=t/);
  assert.equal((await post('submit=ahrefs&AHREFS_API_KEY=k')).status, 200);
  assert.match(await (await post('submit=wp&WP_USER=u&WP_APP_PASSWORD=a+b')).text(), /All connected/);
  const r = await done;
  assert.deepEqual(r.saved.sort(), ['ahrefs', 'notion', 'wp']);
  assert.deepEqual(r.pending, []);
});

test('bulk Save with nothing typed says so, and a half-filled service errors while another still saves', async () => {
  const d = tmp();
  const { openSession, post, done } = await startForm(['notion', 'ahrefs'], d, { explicit: false });
  await openSession();
  assert.match(await (await post('submit=all&NOTION_TOKEN=&NOTION_KEYWORDS_DB=&AHREFS_API_KEY=')).text(), /Nothing to save yet/);
  const res = await post('submit=all&NOTION_TOKEN=t&NOTION_KEYWORDS_DB=&AHREFS_API_KEY=k');
  const html = await res.text();
  assert.equal(res.status, 400);
  assert.match(html, /Please fill in every field/);
  assert.ok(!html.includes('Nothing to save yet'));
  const env = fs.readFileSync(path.join(d, '.env'), 'utf8');
  assert.match(env, /AHREFS_API_KEY=k/);
  assert.ok(!env.includes('NOTION_TOKEN'));
  await post('submit=finish');
  await done;
});

test('an untouched saved service is not re-verified', async () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, '.env'), 'OLD_KEY=old\nOLD_NAME=n\n');
  let calls = 0;
  const services = {
    old: { label: 'Old', fields: [{ key: 'OLD_NAME', label: 'n', secret: false, help: 'h' }, { key: 'OLD_KEY', label: 'k', secret: true, help: 'h' }], verify: async () => (calls++, { ok: false, reason: 'rejected' }) },
    ...fake(),
  };
  const { openSession, post, done } = await startForm(['old', 'fake'], d, { verify: true, services, explicit: false });
  await openSession();
  assert.equal((await post('submit=all&OLD_NAME=n&OLD_KEY=&FAKE_KEY=good')).status, 200);
  assert.equal(calls, 0);
  assert.deepEqual((await done).failed, []);
});

test('Finish later closes the server and reports what is still pending', async () => {
  const d = tmp();
  const { openSession, post, done } = await startForm(['notion', 'wp'], d);
  await openSession();
  await post('submit=finish');
  assert.deepEqual((await done).pending.sort(), ['notion', 'wp']);
});

test('the server gives up after too many attempts', async () => {
  const d = tmp();
  const { openSession, post, done } = await startForm(['fake'], d, { verify: true, services: fake() });
  done.catch(() => {});
  await openSession();
  let last;
  for (let i = 0; i < 31; i++) last = await post('submit=fake&FAKE_KEY=nope');
  assert.equal(last.status, 429);
  await assert.rejects(done, /Too many attempts/);
});

test('the server times out and closes when nobody uses it', async () => {
  const { done } = await startForm(['ahrefs'], tmp(), { timeoutMs: 150 });
  await assert.rejects(done, /Timed out/);
});

test('writeEnvVars replaces .env in one step, keeps other lines, and leaves no temp file', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, '.env'), '# keep me\nA=1\nB=2\n');
  writeEnvVars(d, { B: 'two words', C: '3' });
  assert.equal(fs.readFileSync(path.join(d, '.env'), 'utf8'), '# keep me\nA=1\nB="two words"\nC=3\n');
  assert.deepEqual(fs.readdirSync(d).filter((f) => f.endsWith('.tmp')), []);
});

test('a saved service the form was asked to connect is checked again: saving it blank does not mark it connected', async () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, '.env'), 'FAKE_KEY=old\n');
  const { openSession, post, done } = await startForm(['fake'], d, { verify: true, services: fake(), explicit: true });
  await openSession();
  const blank = await post('submit=fake&FAKE_KEY=');
  assert.equal(blank.status, 400, 'old key is rejected, the form stays open');
  assert.match(await blank.text(), /Bad key\./);
  await post('submit=all&FAKE_KEY=');
  assert.equal((await post('submit=fake&FAKE_KEY=good')).status, 200);
  assert.deepEqual((await done).saved, ['fake']);
});

test('auth --serve prints the link and the result lines, exits 0 when connected, 1 with pending, and never prints a value', async () => {
  for (const finishLater of [false, true]) {
    const d = tmp();
    const lines = [];
    const orig = console.log;
    console.log = (...a) => lines.push(a.join(' '));
    let code;
    try {
      const run = auth({ args: ['ahrefs'], flags: { serve: true, 'no-open': true, 'no-verify': true }, cwd: d }).then((c) => { code = c; });
      let link;
      for (let i = 0; i < 50 && !link; i++) { await new Promise((r) => setTimeout(r, 40)); link = lines.join('\n').match(/http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]+/)?.[0]; }
      const origin = new URL(link).origin;
      const first = await fetch(link, { redirect: 'manual' });
      const cookie = first.headers.get('set-cookie').split(';')[0];
      await fetch(origin + '/form', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin, cookie }, body: finishLater ? 'submit=finish' : 'submit=ahrefs&AHREFS_API_KEY=value-never-printed' });
      await run;
    } finally { console.log = orig; }
    const out = lines.join('\n');
    assert.ok(!out.includes('value-never-printed'));
    if (finishLater) { assert.equal(code, 1); assert.match(out, /Ahrefs is still not connected/); } else { assert.equal(code, 0); assert.match(out, /\u2713 Ahrefs saved to \.env\./); }
  }
  const d = tmp();
  // Every service is set, so `--serve` with no names has nothing to ask and must exit at once.
  fs.writeFileSync(path.join(d, '.env'), 'AHREFS_API_KEY=a\nNOTION_TOKEN=n\nNOTION_KEYWORDS_DB=d\nWP_USER=u\nWP_APP_PASSWORD=p\n');
  const lines = [];
  const orig = console.log; console.log = (...a) => lines.push(a.join(' '));
  let code;
  try { code = await auth({ args: [], flags: { serve: true, 'no-open': true }, cwd: d }); } finally { console.log = orig; }
  assert.equal(code, 0);
});
