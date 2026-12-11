import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseEnv, writeEnvVars, ensureGitignore } from '../src/env.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));

test('parseEnv reads plain and quoted values, ignores comments', () => {
  assert.deepEqual(parseEnv('# c\nA=1\nB="x y"\nC=\n'), { A: '1', B: 'x y', C: '' });
});

test('writeEnvVars updates in place, appends new, keeps other lines, mode 0600', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, '.env'), '# keep\nA=old\nZ=1\n');
  writeEnvVars(d, { A: 'new', B: 'has space' });
  const text = fs.readFileSync(path.join(d, '.env'), 'utf8');
  assert.equal(text, '# keep\nA=new\nZ=1\nB="has space"\n');
  if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(d, '.env')).mode & 0o777, 0o600);
  assert.deepEqual(parseEnv(text), { A: 'new', Z: '1', B: 'has space' });
});

test('ensureGitignore adds only what is missing', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, '.gitignore'), 'node_modules\n.env');
  assert.deepEqual(ensureGitignore(d, ['.env', 'reference/']), ['reference/']);
  assert.deepEqual(ensureGitignore(d, ['.env', 'reference/']), []);
  assert.equal(fs.readFileSync(path.join(d, '.gitignore'), 'utf8'), 'node_modules\n.env\nreference/\n');
});
