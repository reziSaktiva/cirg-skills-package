import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { check, referencesStatus } from '../src/commands/check.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));

test('reports missing variables by name and the fix command', async () => {
  const r = await check('cirg-keyword-research', { cwd: tmp(), offline: true, env: { NOTION_TOKEN: 'x' } });
  assert.equal(r.ok, false);
  assert.deepEqual(r.missing.map((m) => m.service), ['notion', 'dataforseo']);
  assert.deepEqual(r.missing[0].vars, ['NOTION_KEYWORDS_DB']);
  assert.equal(r.missing[1].fix, 'npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git auth dataforseo');
  assert.ok(!JSON.stringify(r).includes('"x"'), 'must not echo values');
});

test('ok when everything is set (offline)', async () => {
  const env = { WP_URL: 'u', WP_USER: 'n', WP_APP_PASSWORD: 'p' };
  const d = tmp();
  fs.mkdirSync(path.join(d, 'reference/articles'), { recursive: true });
  fs.writeFileSync(path.join(d, 'reference/articles/a.md'), 'x');
  fs.writeFileSync(path.join(d, 'reference/tags.md'), 'x');
  const r = await check('cirg-recipe-draft', { cwd: d, offline: true, env });
  assert.equal(r.ok, true);
  assert.equal(r.references.status, 'fresh');
});

test('references: missing, fresh, stale', () => {
  const d = tmp();
  assert.equal(referencesStatus(d), 'missing');
  fs.mkdirSync(path.join(d, 'reference/articles'), { recursive: true });
  const f = path.join(d, 'reference/articles/a.md');
  fs.writeFileSync(f, 'x');
  assert.equal(referencesStatus(d), 'missing'); // no tags.md yet
  fs.writeFileSync(path.join(d, 'reference/tags.md'), 'x');
  assert.equal(referencesStatus(d), 'fresh');
  assert.equal(referencesStatus(d, Date.now() + 8 * 86400000), 'stale');
});

test('unknown skill throws', async () => {
  await assert.rejects(check('nope', { cwd: tmp(), offline: true, env: {} }), /Unknown skill/);
});
