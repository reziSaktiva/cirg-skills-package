import test from 'node:test';
import assert from 'node:assert/strict';
import { fromAhrefsData } from '../src/ahrefs-data.mjs';

test('relatedTerms: a data-file key with extra inner spaces still matches the seed', async () => {
  const a = fromAhrefsData({ related: { 'Beef  Stew': [{ keyword: 'x y z', volume: 1, difficulty: 1 }] } });
  assert.equal((await a.relatedTerms('beef stew')).ok, true);
});
