import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { renderWidget, parsePaste, pasteFromClipboard, watchClipboard, PASTE_MARKER } from '../src/commands/auth.mjs';
import { installEnvDeny } from '../src/commands/init.mjs';
import { SERVICES } from '../src/services.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));
const fake = (verifyOk = true) => ({
  fake: { label: 'Fake', fields: [{ key: 'FAKE_USER', label: 'u', secret: false, help: 'h' }, { key: 'FAKE_KEY', label: 'k', secret: true, help: 'h' }], verify: async (env) => (verifyOk && env.FAKE_KEY === 'good' ? { ok: true } : { ok: false, reason: 'nope' }) },
});
const text = (...l) => [PASTE_MARKER, ...l].join('\n') + '\n';

const template = fs.readFileSync(new URL('../templates/keys-widget.html', import.meta.url), 'utf8');
const script = template.match(/<script>([\s\S]*)<\/script>/)[1];

test('widget template: one placeholder, no network, no sendPrompt, parses with real data', () => {
  assert.equal(template.split('__SERVICES__').length - 1, 1);
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|<form|action=/.test(template));
  assert.ok(!/sendPrompt/.test(template), 'the form has no way to write into the chat');
  const html = renderWidget(Object.keys(SERVICES), {});
  assert.doesNotThrow(() => new vm.Script(html.match(/<script>([\s\S]*)<\/script>/)[1]));
  for (const s of Object.values(SERVICES)) for (const f of s.fields) assert.ok(html.includes(f.key));
});

test('renderWidget: bulk and single, never a value; page mode is standalone', () => {
  const env = { AHREFS_API_KEY: 'super-secret-value' };
  const one = renderWidget(['ahrefs'], env);
  assert.ok(!one.includes('NOTION_TOKEN') && !one.includes('super-secret-value'));
  assert.ok(renderWidget(['notion', 'ahrefs', 'wp'], env).includes('WP_APP_PASSWORD'));
  const page = renderWidget(['wp'], {}, { page: true });
  assert.match(page, /^<!doctype html>/);
  assert.match(page, /--surface-2:/);
  assert.ok(!renderWidget(['wp'], {}).includes('</script><script'));
});

// A tiny DOM, enough to run the widget script: type values, press Copy, read the clipboard text.
function runWidget(services, typed, { clipboardOk = true } = {}) {
  const els = {}; const made = [];
  const el = (tag) => ({ tag, children: [], attrs: {}, style: {}, listeners: {}, value: '', hidden: false, textContent: '',
    appendChild(c) { this.children.push(c); return c; }, removeChild() {}, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; },
    addEventListener(e, f) { this.listeners[e] = f; }, select() {}, focus() {} });
  for (const id of ['svcs', 'msg', 'copy', 'manual', 'box', 'copied']) els[id] = el('x');
  const document = { getElementById: (id) => els[id], createElement: (t) => { const e = el(t); made.push(e); return e; }, body: el('body'), execCommand: () => false };
  let clip = null; const prompts = [];
  const navigator = clipboardOk ? { clipboard: { writeText: (t) => { clip = t; return Promise.resolve(); } } } : {};
  const ctx = { document, navigator, sendPrompt: (t) => prompts.push(t) };
  vm.runInNewContext(script.replace('__SERVICES__', JSON.stringify(services)), ctx);
  const inputs = made.filter((e) => e.tag === 'input');
  for (const i of inputs) i.value = typed[i.attrs['data-key']] ?? '';
  els.copy.listeners.click();
  return { inputs, els, prompts, clip: () => clip };
}

test('widget Save builds the marker text and wipes the fields, and writes nothing to the chat', async () => {
  const services = Object.entries(SERVICES).map(([name, s]) => ({ name, label: s.label, connected: false, fields: s.fields.map((f) => ({ key: f.key, label: f.label, secret: !!f.secret, help: f.help })) }));
  const r = runWidget(services, { AHREFS_API_KEY: ' key-1\n', WP_USER: 'me', NOTION_TOKEN: '' });
  await new Promise((x) => setImmediate(x));
  assert.equal(r.clip(), `${PASTE_MARKER}\nAHREFS_API_KEY=key-1\nWP_USER=me\n`);
  assert.ok(r.inputs.every((i) => i.value === ''));
  assert.deepEqual(r.prompts, []);
  assert.match(r.els.msg.textContent, /Saving on this computer/);
});

test('widget Save with nothing typed copies nothing; a blocked clipboard shows the text to copy by hand', async () => {
  const services = [{ name: 'fake', label: 'F', connected: false, fields: [{ key: 'FAKE_KEY', label: 'k', secret: true, help: '' }] }];
  const empty = runWidget(services, {});
  assert.equal(empty.clip(), null);
  assert.deepEqual(empty.prompts, []);
  const blocked = runWidget(services, { FAKE_KEY: 'abc' }, { clipboardOk: false });
  assert.equal(blocked.els.box.value, `${PASTE_MARKER}\nFAKE_KEY=abc\n`);
  assert.equal(blocked.els.manual.hidden, false);
  assert.deepEqual(blocked.prompts, []);
});

test('parsePaste needs the marker, keeps only the named services keys, counts the rest', () => {
  assert.equal(parsePaste('FAKE_KEY=x', ['fake'], fake()), null);
  const p = parsePaste(text('FAKE_USER=me', 'FAKE_KEY=a=b c', 'OTHER=zzz', 'junk'), ['fake'], fake());
  assert.deepEqual(p.values, { FAKE_USER: 'me', FAKE_KEY: 'a=b c' });
  assert.equal(p.ignored, 2);
});

test('paste: saves without calling the service, clears the clipboard, prints no value', async () => {
  const d = tmp(); let cleared = 0;
  const r = await pasteFromClipboard(['fake'], d, { services: fake(), read: () => ({ text: text('FAKE_USER=me', 'FAKE_KEY=good') }), clear: () => (cleared++, true) });
  assert.deepEqual(r.saved, ['fake']);
  assert.equal(cleared, 1);
  assert.match(fs.readFileSync(path.join(d, '.env'), 'utf8'), /FAKE_KEY=good/);
  assert.ok(!JSON.stringify(r).includes('good'));
});

test('paste: by default a bad key is still saved (doctor checks later); with verify it is rejected and nothing is saved', async () => {
  const d0 = tmp();
  const kept = await pasteFromClipboard(['fake'], d0, { services: fake(), read: () => ({ text: text('FAKE_USER=me', 'FAKE_KEY=bad') }), clear: () => true });
  assert.deepEqual(kept.saved, ['fake']);
  assert.match(fs.readFileSync(path.join(d0, '.env'), 'utf8'), /FAKE_KEY=bad/);
  const d = tmp(); let cleared = 0;
  const r = await pasteFromClipboard(['fake'], d, { services: fake(), verify: true, read: () => ({ text: text('FAKE_USER=me', 'FAKE_KEY=bad') }), clear: () => (cleared++, true) });
  assert.deepEqual(r.failed, ['fake']);
  assert.equal(r.reasons.fake, 'nope');
  assert.equal(cleared, 1);
  assert.ok(!fs.existsSync(path.join(d, '.env')));
});

test('paste: a clipboard that is not ours is left alone; an unreadable one is an error', async () => {
  let cleared = 0;
  const other = await pasteFromClipboard(['fake'], tmp(), { services: fake(), read: () => ({ text: 'my shopping list' }), clear: () => (cleared++, true) });
  assert.match(other.error, /no keys from the form/);
  assert.equal(cleared, 0);
  const bad = await pasteFromClipboard(['fake'], tmp(), { services: fake(), read: () => ({ error: 'Could not read the clipboard.' }) });
  assert.match(bad.error, /clipboard/);
});

test('watch waits past other clipboard content, saves once the form is saved, then clears', async () => {
  const d = tmp(); let n = 0; let cleared = 0;
  const reads = [{ text: 'my shopping list' }, { text: 'still not ours' }, { text: text('FAKE_USER=me', 'FAKE_KEY=good') }];
  const r = await watchClipboard(['fake'], d, { services: fake(), intervalMs: 1, read: () => reads[Math.min(n++, 2)], clear: () => (cleared++, true) });
  assert.deepEqual(r.saved, ['fake']);
  assert.equal(n, 3);
  assert.equal(cleared, 1);
});

test('watch times out when nothing is saved, and stops at once when the clipboard cannot be read', async () => {
  const t = await watchClipboard(['fake'], tmp(), { services: fake(), intervalMs: 1, timeoutMs: 5, read: () => ({ text: 'x' }) });
  assert.match(t.error, /Timed out/);
  const e = await watchClipboard(['fake'], tmp(), { services: fake(), intervalMs: 1, timeoutMs: 1000, read: () => ({ error: 'Could not read the clipboard.' }) });
  assert.match(e.error, /read the clipboard/);
});

test('installEnvDeny adds Read(./.env) once, keeps other settings, skips invalid JSON', () => {
  const d = tmp();
  assert.equal(installEnvDeny(d), 'created');
  assert.equal(installEnvDeny(d), 'unchanged');
  const f = path.join(d, '.claude', 'settings.json');
  const s = JSON.parse(fs.readFileSync(f, 'utf8')); s.model = 'x'; fs.writeFileSync(f, JSON.stringify(s));
  fs.rmSync(f); fs.writeFileSync(f, JSON.stringify({ model: 'x', permissions: { deny: ['Bash(rm)'] } }));
  assert.equal(installEnvDeny(d), 'updated');
  assert.deepEqual(JSON.parse(fs.readFileSync(f, 'utf8')), { model: 'x', permissions: { deny: ['Bash(rm)', 'Read(./.env)', 'Bash(cat .env*)', 'Bash(grep * .env*)'] } });
  fs.writeFileSync(f, '{nope');
  assert.equal(installEnvDeny(d), 'skipped');
  fs.writeFileSync(f, JSON.stringify({ permissions: { deny: 'x' } }));
  assert.equal(installEnvDeny(d), 'skipped');
});

test('clipboard: an empty clipboard reads as empty text, a missing tool is an error, clear is confirmed by reading back', async () => {
  const { readClipboard, clearClipboard } = await import('../src/clipboard.mjs');
  assert.deepEqual(readClipboard('linux', () => ({ status: 1, stdout: '' })), { text: '' });
  assert.match(readClipboard('linux', () => ({ error: new Error('ENOENT') })).error, /Could not read/);
  let held = 'secret';
  const run = (cmd, args, o) => { if (o.input === '') held = ''; return { status: 0, stdout: held }; };
  assert.equal(clearClipboard('darwin', run), true);
  assert.equal(clearClipboard('darwin', () => ({ status: 0, stdout: 'secret' })), false);
});

test('paste: a write error keeps the keys on the clipboard', async () => {
  let cleared = 0;
  const d = tmp(); fs.mkdirSync(path.join(d, '.env'));
  const r = await pasteFromClipboard(['fake'], d, { services: fake(), read: () => ({ text: text('FAKE_USER=me', 'FAKE_KEY=good') }), clear: () => (cleared++, true) });
  assert.match(r.error, /Could not write .env/);
  assert.equal(cleared, 0);
});
