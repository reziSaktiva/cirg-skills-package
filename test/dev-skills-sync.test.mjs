import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEV_SKILLS, COPIES } from '../scripts/sync-dev-skills.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = (dir, base = dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  assert.ok(!e.isSymbolicLink(), `${p} must be a real file, not a symlink`);
  return e.isDirectory() ? files(p, base) : [[path.relative(base, p), fs.readFileSync(p, 'utf8')]];
}).sort(([a], [b]) => a.localeCompare(b));

for (const name of DEV_SKILLS) {
  test(`dev skill ${name}: .claude and .cursor copies match .agents (run node scripts/sync-dev-skills.mjs)`, () => {
    const src = files(path.join(root, '.agents/skills', name));
    for (const copy of COPIES) assert.deepEqual(files(path.join(root, copy, name)), src, `${copy}/${name} differs`);
  });
}
