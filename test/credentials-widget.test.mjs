import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describeServices } from '../src/commands/auth.mjs';
import { SERVICES } from '../src/services.mjs';

const file = fileURLToPath(new URL('../skills/cirg-setup/references/credentials-widget.html', import.meta.url));
const html = fs.readFileSync(file, 'utf8');
const script = html.match(/<script>([\s\S]*)<\/script>/)[1];

test('widget template has one placeholder and a script that parses with real service data filled in', () => {
  assert.equal(html.split('__SERVICES__').length - 1, 1);
  const data = JSON.stringify(describeServices(Object.keys(SERVICES), {}));
  assert.doesNotThrow(() => new Function(script.replace('__SERVICES__', data)));
});

test('widget hands the typed values to the message box through sendPrompt and nowhere else', () => {
  const calls = [...script.matchAll(/sendPrompt\(/g)];
  assert.equal(calls.length, 1);
  assert.match(script, /JSON\.stringify\(c\.values\)/);
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|clipboard/.test(script));
});

test('widget sends only field keys the CLI knows, in the {KEY: value} shape --from-file reads', () => {
  const data = describeServices(Object.keys(SERVICES), {});
  assert.ok(data.every((s) => s.fields.every((f) => /^[A-Z_]+$/.test(f.key))));
  assert.doesNotMatch(html, /Build command|Copy command|Terminal panel/);
});

test('widget escapes backticks in the JSON so a value cannot close the code fence, and needs sendPrompt', () => {
  assert.match(script, /replace\(\/`\/g, '\\\\u0060'\)/);
  assert.match(script, /typeof sendPrompt !== 'function'/);
});
