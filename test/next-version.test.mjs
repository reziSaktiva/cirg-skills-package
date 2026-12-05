import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const next = (main, current, level) =>
  execFileSync('node', ['scripts/next-version.mjs', main, current, level], { encoding: 'utf8' }).trim();

test('bumps patch, minor, major from main version', () => {
  assert.equal(next('0.3.0', '0.3.0', 'patch'), '0.3.1');
  assert.equal(next('0.3.0', '0.3.0', 'minor'), '0.4.0');
  assert.equal(next('0.3.0', '0.3.0', 'major'), '1.0.0');
});

test('changes an earlier auto bump when the label changes', () => {
  assert.equal(next('0.3.0', '0.3.1', 'minor'), '0.4.0');
});

test('leaves a matching or hand-set version alone', () => {
  assert.equal(next('0.3.0', '0.3.1', 'patch'), '');
  assert.equal(next('0.3.0', '2.0.0', 'patch'), '');
});

test('never lowers a version that is already ahead of main', () => {
  assert.equal(next('0.2.0', '0.3.0', 'patch'), '');
  assert.equal(next('0.2.0', '0.3.0', 'minor'), '');
  assert.equal(next('0.2.0', '0.2.0', 'minor'), '0.3.0');
});
