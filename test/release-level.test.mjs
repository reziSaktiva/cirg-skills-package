import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const level = (input) => execFileSync('node', ['scripts/release-level.mjs'], { input, encoding: 'utf8' }).trim();

test('fixes and chores are a patch', () => assert.equal(level('fix/typo\nci/skip-bump\ndocs/readme\n'), 'patch'));
test('a feat branch makes it minor', () => assert.equal(level('fix/typo\nfeat/auth-bulk-form\n'), 'minor'));
test('a feat title makes it minor', () => assert.equal(level('feat: new skill\n'), 'minor'));
test('a bang or BREAKING makes it major', () => {
  assert.equal(level('feat!/rename-cli\nfix/x\n'), 'major');
  assert.equal(level('fix/x\nBREAKING: drop node 18\n'), 'major');
});
test('nothing means patch', () => assert.equal(level(''), 'patch'));
