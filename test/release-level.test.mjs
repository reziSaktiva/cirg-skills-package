import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const level = (input) => execFileSync('node', ['scripts/release-level.mjs'], { input, encoding: 'utf8' }).trim();

test('fix is a patch', () => assert.equal(level('fix/typo\n'), 'patch'));
test('feat is minor and beats fix', () => assert.equal(level('fix/typo\nfeat/auth-bulk-form\n'), 'minor'));
test('a feat title is minor', () => assert.equal(level('feat: new skill\n'), 'minor'));
test('a bang or BREAKING CHANGE is major', () => {
  assert.equal(level('feat!/rename-cli\nfix/x\n'), 'major');
  assert.equal(level('fix!: drop node 18\n'), 'major');
  assert.equal(level('fix/x\nBREAKING CHANGE: new env names\n'), 'major');
});
test('docs, chore, style, refactor, test and ci change nothing', () => {
  assert.equal(level('docs/readme\nchore/deps\nstyle/format\nrefactor/auth\ntest/more\nci/skip-bump\n'), 'none');
});
test('docs plus fix is still a patch', () => assert.equal(level('docs/readme\nfix/typo\n'), 'patch'));
test('nothing means none', () => assert.equal(level(''), 'none'));
