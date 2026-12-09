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

test('widget never sends what is typed to the chat: only a fixed text goes through sendPrompt', () => {
  const calls = [...script.matchAll(/sendPrompt\(([^)]*)\)/g)].map((m) => m[1]);
  assert.deepEqual(calls, ["'I ran the command.'"]);
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(script));
});

test('widget builds the --from-env command the CLI understands', () => {
  assert.match(script, /npm run cirg:auth -- ' \+ c\.names\.join\(' '\) \+ ' --from-env/);
});
