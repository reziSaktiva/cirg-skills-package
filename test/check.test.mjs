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
  assert.deepEqual(r.missing.map((m) => m.service), ['notion', 'ahrefs']);
  assert.deepEqual(r.missing[0].vars, ['NOTION_KEYWORDS_DB']);
  assert.equal(r.missing[1].fix, 'Say "connect ahrefs" and your agent will open a form to connect it (cirg-setup skill).');
  assert.ok(!JSON.stringify(r).includes('"x"'), 'must not echo values');
});

test('ok when everything is set (offline)', async () => {
  const env = { WP_USER: 'n', WP_APP_PASSWORD: 'p' };
  const d = tmp();
  fs.mkdirSync(path.join(d, 'reference/articles'), { recursive: true });
  fs.mkdirSync(path.join(d, 'reference/voice'));
  fs.writeFileSync(path.join(d, 'reference/articles/a.md'), 'x');
  fs.writeFileSync(path.join(d, 'reference/tags.md'), 'x');
  const r = await check('cirg-create-recipe-draft', { cwd: d, offline: true, env });
  assert.equal(r.ok, true);
  assert.equal(r.references.status, 'fresh');
});

test('recipe draft: needs no account to start; WordPress and Notion are optional and reported', async () => {
  const d = tmp();
  const r = await check('cirg-create-recipe-draft', { cwd: d, offline: true, env: {} });
  assert.equal(r.ok, true);
  assert.deepEqual(r.missing, []);
  assert.deepEqual(r.optional.map((o) => [o.service, o.status]), [['notion', 'missing'], ['wp', 'missing']]);
  assert.equal(r.optional[1].fix, 'Say "connect wp" and your agent will open a form to connect it (cirg-setup skill).');
  const ready = await check('cirg-create-recipe-draft', { cwd: d, offline: true, env: { WP_USER: 'u', WP_APP_PASSWORD: 'p', NOTION_TOKEN: 't', NOTION_KEYWORDS_DB: 'd' } });
  assert.deepEqual(ready.optional.map((o) => o.status), ['ready', 'ready']);
});

test('references: missing, fresh, stale', () => {
  const d = tmp();
  assert.equal(referencesStatus(d), 'missing');
  fs.mkdirSync(path.join(d, 'reference/articles'), { recursive: true });
  fs.mkdirSync(path.join(d, 'reference/voice'));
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

test('short videos: the ElevenLabs key and voice are needed, named by variable, never echoed', async () => {
  const none = await check('cirg-create-short-videos', { cwd: tmp(), offline: true, env: {} });
  assert.equal(none.ok, false);
  assert.deepEqual(none.missing.map((m) => [m.service, m.vars]), [['elevenlabs', ['ELEVENLABS_API_KEY', 'ELEVENLABS_VOICE_ID']]]);
  assert.match(none.missing[0].fix, /connect elevenlabs/);
  const half = await check('cirg-create-short-videos', { cwd: tmp(), offline: true, env: { ELEVENLABS_API_KEY: 'sekret-voice-key' } });
  assert.deepEqual(half.missing[0].vars, ['ELEVENLABS_VOICE_ID']);
  assert.ok(!JSON.stringify(half).includes('sekret-voice-key'), 'must not echo values');
  const ok = await check('cirg-create-short-videos', { cwd: tmp(), offline: true, env: { ELEVENLABS_API_KEY: 'k', ELEVENLABS_VOICE_ID: 'v' } });
  assert.equal(ok.ok, true);
});

test('short videos: the live check reads the voice and maps a bad key and a missing voice to plain reasons', async () => {
  const env = { ELEVENLABS_API_KEY: 'sekret-voice-key', ELEVENLABS_VOICE_ID: 'abc 123' };
  const real = globalThis.fetch;
  const seen = [];
  const answer = (status) => { globalThis.fetch = async (url, init) => { seen.push({ url: String(url), key: init.headers['xi-api-key'] }); return { ok: status === 200, status }; }; };
  try {
    answer(200);
    assert.equal((await check('cirg-create-short-videos', { cwd: tmp(), env })).ok, true);
    assert.equal(seen[0].url, 'https://api.elevenlabs.io/v1/voices/abc%20123', 'a free read of the voice, not a paid speech call');
    assert.equal(seen[0].key, 'sekret-voice-key');
    answer(401);
    const bad = await check('cirg-create-short-videos', { cwd: tmp(), env });
    assert.match(bad.invalid[0].reason, /rejected the API key/);
    assert.ok(!JSON.stringify(bad).includes('sekret-voice-key'));
    for (const status of [404, 422]) {
      answer(status);
      assert.match((await check('cirg-create-short-videos', { cwd: tmp(), env })).invalid[0].reason, /cannot find that voice/);
    }
    answer(500);
    assert.match((await check('cirg-create-short-videos', { cwd: tmp(), env })).invalid[0].reason, /answered 500/);
  } finally {
    globalThis.fetch = real;
  }
});

test('short videos: VOICE_TOOL=fish does not need the ElevenLabs keys', async () => {
  const r = await check('cirg-create-short-videos', { cwd: tmp(), offline: true, env: { VOICE_TOOL: 'fish' } });
  assert.equal(r.ok, true);
});
