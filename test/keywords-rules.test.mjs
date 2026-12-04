import test from 'node:test';
import assert from 'node:assert/strict';
import { sendable, normalizeKeyword, pickKdSv, chooseCountries, tierAndScore } from '../src/keywords/rules.mjs';

test('keyword limits: 3..80 chars, max 10 words', () => {
  assert.equal(sendable('ab'), false);
  assert.equal(sendable('abc'), true);
  assert.equal(sendable('a '.repeat(11).trim()), false);
  assert.equal(sendable('x'.repeat(81)), false);
  assert.equal(normalizeKeyword('  Beef  Stir Fry '), 'beef stir fry');
});

test('pickKdSv: higher SV/(KD+1) wins, tie goes to US, needs both numbers', () => {
  assert.equal(pickKdSv({ sv: 1000, kd: 9 }, { sv: 500, kd: 0 }).from, 'AU'); // 100 vs 500
  assert.equal(pickKdSv({ sv: 1000, kd: 9 }, { sv: 1000, kd: 9 }).from, 'US'); // tie
  assert.equal(pickKdSv({ sv: 1000, kd: null }, { sv: 10, kd: 5 }).from, 'AU'); // US has no KD
  assert.equal(pickKdSv({ sv: null, kd: null }, undefined), null);
});

test('chooseCountries: top 2 by volume, existing options only, drops zero volume', () => {
  const opts = ['USA', 'Australia', 'UK'];
  const dist = [{ iso: 'GB', sv: 50 }, { iso: 'US', sv: 900 }, { iso: 'AU', sv: 10 }, { iso: 'CA', sv: 5000 }, { iso: 'IN', sv: 0 }];
  assert.deepEqual(chooseCountries(dist, opts), ['USA', 'UK']); // CA has no option; top 2 of what is left
  assert.deepEqual(chooseCountries(dist, [...opts, 'Canada']), ['Canada', 'USA']); // clear name match
  assert.deepEqual(chooseCountries([{ iso: 'IN', sv: 0 }], opts), []);
});

test('tier and score follow the Notion formula', () => {
  assert.deepEqual(tierAndScore(10, 2000, ['USA', 'Australia']), { tier: 1, eligible: true, score: 3_000_000 + Math.round(2000 / 11) });
  assert.equal(tierAndScore(10, 2000, ['USA']).tier, 2);
  assert.equal(tierAndScore(10, 2000, ['UK']).tier, 3);
  assert.equal(tierAndScore(30, 2000, ['USA']).eligible, false); // KD must be < 30
  assert.equal(tierAndScore(10, 1000, ['USA']).eligible, false); // SV must be > 1000
  assert.equal(tierAndScore(40, 410, ['USA']).score, 10); // weight 0: only SV/(KD+1)
});
