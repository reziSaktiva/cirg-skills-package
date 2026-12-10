import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describeServices } from '../src/commands/auth.mjs';
import { SERVICES } from '../src/services.mjs';

const file = fileURLToPath(new URL('../skills/cirg-setup/references/connect-widget.html', import.meta.url));
const html = fs.readFileSync(file, 'utf8');
const script = html.match(/<script>([\s\S]*)<\/script>/)[1];

test('widget template has one __SERVICES__ and one __LINK__ placeholder and a script that parses with real data filled in', () => {
  assert.equal(html.split('__SERVICES__').length - 1, 1);
  assert.equal(html.split('__LINK__').length - 1, 1);
  const data = JSON.stringify(describeServices(Object.keys(SERVICES), {}));
  const filled = script.replace('__SERVICES__', data).replace('__LINK__', JSON.stringify('http://127.0.0.1:5555/abcdef'));
  assert.doesNotThrow(() => new Function(filled));
});

test('widget holds no secret: no input of any kind, no network, no clipboard, one fixed sendPrompt text', () => {
  assert.ok(!/<input|<textarea|type=.password/i.test(html), 'no input fields');
  assert.ok(!/createElement\('input'\)|createElement\("input"\)/.test(script));
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|clipboard|WebSocket/.test(script));
  const calls = [...script.matchAll(/sendPrompt\(([^)]*)\)/g)];
  assert.equal(calls.length, 1);
  assert.match(calls[0][1], /^'[^'+]*'$/, 'sendPrompt gets one fixed string, never typed or computed values');
});

test('widget only links to the local form: http://127.0.0.1:<port>/<token> and nothing else', () => {
  assert.match(script, /\^http:\\\/\\\/127\\\.0\\\.0\\\.1:\[0-9\]\+\\\/\[0-9a-f\]\+\$/);
  assert.match(script, /rel = 'noopener noreferrer'/);
});

test('the old credentials widget is gone', () => {
  assert.ok(!fs.existsSync(fileURLToPath(new URL('../skills/cirg-setup/references/credentials-widget.html', import.meta.url))));
});

test('a service with a reason shows as Rejected even when its fields are set (connected: true)', () => {
  assert.match(script, /s\.reason \? 'bad' : s\.connected \? 'ok' : 'todo'/);
  assert.match(script, /s\.reason \? 'Rejected' : s\.connected \? 'Connected' : 'Not connected'/);
});
