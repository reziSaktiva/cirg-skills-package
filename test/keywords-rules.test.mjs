import test from 'node:test';
import assert from 'node:assert/strict';
import { sendable, normalizeKeyword, passes, evaluate, trendingMonth, rankCompare, estimateUnits, historyRange } from '../src/keywords/rules.mjs';

test('keyword limits: 3..80 chars, max 10 words, no comma', () => {
  assert.equal(sendable('ab'), false);
  assert.equal(sendable('abc'), true);
  assert.equal(sendable('a '.repeat(11).trim()), false);
  assert.equal(sendable('x'.repeat(81)), false);
  assert.equal(sendable('beef, rice'), false);
  assert.equal(normalizeKeyword('  Beef  Stir Fry '), 'beef stir fry');
});

test('passes: SV above 1000 and KD below 30, both needed', () => {
  assert.equal(passes({ sv: 1001, kd: 29 }), true);
  assert.equal(passes({ sv: 1000, kd: 29 }), false);
  assert.equal(passes({ sv: 5000, kd: 30 }), false);
  assert.equal(passes({ sv: 5000, kd: null }), false);
  assert.equal(passes(null), false);
});

test('evaluate: SV and KD must pass in the same country; USA is first when it passes', () => {
  const split = evaluate({ US: { sv: 2000, kd: 45 }, GB: { sv: 500, kd: 10 } });
  assert.equal(split.best, null);
  const r = evaluate({ NZ: { sv: 1500, kd: 5 }, GB: { sv: 3000, kd: 20 }, US: { sv: 2000, kd: 25 } });
  assert.deepEqual(r.passing.map((c) => c.name), ['USA', 'UK', 'New Zealand']);
  assert.equal(r.best.sv, 2000);
});

test('trendingMonth: the month with the most searches', () => {
  assert.equal(trendingMonth([{ date: '2026-01-01', volume: 10 }, { date: '2026-11-01', volume: 90 }, { date: '2026-12-01', volume: 50 }]), 'November');
  assert.equal(trendingMonth([]), null);
  assert.equal(trendingMonth(undefined), null);
});

test('rankCompare: USA first, then biggest SV, then lowest KD', () => {
  const row = (iso, sv, kd) => ({ best: { iso, sv, kd } });
  const rows = [row('GB', 9000, 5), row('US', 1500, 20), row('US', 3000, 25), row('US', 3000, 10)];
  rows.sort(rankCompare);
  assert.deepEqual(rows.map((r) => [r.best.iso, r.best.sv, r.best.kd]), [['US', 3000, 10], ['US', 3000, 25], ['US', 1500, 20], ['GB', 9000, 5]]);
});

test('estimateUnits: at least 50 per call, 5 countries', () => {
  assert.equal(estimateUnits(0), 0);
  assert.equal(estimateUnits(1), 5 * 56);
  assert.equal(estimateUnits(25), 5 * 25 * 56);
});

test('historyRange: the 12 whole months before this one', () => {
  assert.deepEqual(historyRange(new Date('2026-12-09T00:00:00Z')), { from: '2025-12-01', to: '2026-11-01' });
  assert.deepEqual(historyRange(new Date('2027-01-15T00:00:00Z')), { from: '2026-01-01', to: '2026-12-01' });
});
