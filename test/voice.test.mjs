import test from 'node:test';
import assert from 'node:assert/strict';
import { alignWords, parseFishEvents, speak, subtitleCaptions, wordsFromCharacters } from '../src/video/voice.mjs';

test('wordsFromCharacters groups ElevenLabs character times into words', () => {
  const chars = [...'Hi you.'];
  const a = { characters: chars, character_start_times_seconds: chars.map((_, i) => i / 10), character_end_times_seconds: chars.map((_, i) => i / 10 + 0.1) };
  assert.deepEqual(wordsFromCharacters(a), [{ text: 'Hi', start: 0, end: 0.2 }, { text: 'you.', start: 0.3, end: 0.7 }]);
});

test('parseFishEvents joins audio and shifts word times by each piece offset', () => {
  const ev = (o) => `data: ${JSON.stringify(o)}\n\n`;
  const body = ev({ audio_base64: Buffer.from('ab').toString('base64'), chunk_seq: 0, chunk_audio_offset_sec: 0, alignment: null })
    + ev({ audio_base64: '', chunk_seq: 0, chunk_audio_offset_sec: 0, alignment: { segments: [{ text: 'Hello', start: 0, end: 0.4 }] } })
    + ev({ audio_base64: Buffer.from('cd').toString('base64'), chunk_seq: 1, chunk_audio_offset_sec: 1.5, alignment: { segments: [{ text: 'there', start: 0.1, end: 0.5 }] } });
  const out = parseFishEvents(body);
  assert.equal(out.audio.toString(), 'abcd');
  assert.deepEqual(out.words, [{ text: 'Hello', start: 0, end: 0.4 }, { text: 'there', start: 1.6, end: 2 }]);
});

test('alignWords keeps the script words when the tool spells numbers out', () => {
  const spoken = ['fryer', 'to', 'three', 'hundred', 'sixty', 'degrees'].map((text, i) => ({ text, start: i, end: i + 0.5 }));
  assert.deepEqual(alignWords('Fryer to 360 degrees.', spoken).map((w) => [w.text, w.start, w.end]), [['Fryer', 0, 0.5], ['to', 1, 1.5], ['360', 2, 4.5], ['degrees.', 5, 5.5]]);
});

test('subtitleCaptions shows up to three words with the spoken one highlighted', () => {
  const words = ["Don't", 'miss', 'this', 'garlic', 'bread.', 'All', 'set!'].map((text, i) => ({ text, start: i * 0.4, end: i * 0.4 + 0.3 }));
  const caps = subtitleCaptions(words);
  assert.deepEqual(caps.map((c) => [c.text, c.highlight]), [["Don't miss this", 0], ["Don't miss this", 1], ["Don't miss this", 2], ['garlic bread', 0], ['garlic bread', 1], ['All set!', 0], ['All set!', 1]]);
  assert.equal(caps[0].end, caps[1].start);
  assert.ok(caps.every((c) => c.style === 'subtitle' && c.end > c.start));
});

test('speak says which key is missing and calls the tool with it', async () => {
  await assert.rejects(speak('fish', 'Hi', {}), /FISH_AUDIO_API_KEY=/);
  await assert.rejects(speak('elevenlabs', 'Hi', { ELEVENLABS_API_KEY: 'k' }), /ELEVENLABS_VOICE_ID.*connect elevenlabs/);
  await assert.rejects(speak('elevenlabs', 'Hi', {}), /ELEVENLABS_API_KEY.*connect elevenlabs/);
  await assert.rejects(speak('nope', 'Hi', {}), /Unknown voice tool/);
  let seen;
  const fetchImpl = async (url, init) => { seen = { url, init }; return { ok: true, json: async () => ({ audio_base64: 'AA==', alignment: { characters: ['H', 'i'], character_start_times_seconds: [0, 0.1], character_end_times_seconds: [0.1, 0.2] } }) }; };
  const out = await speak('elevenlabs', 'Hi', { ELEVENLABS_API_KEY: 'k', ELEVENLABS_VOICE_ID: 'v' }, { fetchImpl });
  assert.match(seen.url, /text-to-speech\/v\/with-timestamps/);
  assert.equal(seen.init.headers['xi-api-key'], 'k');
  assert.equal(JSON.parse(seen.init.body).model_id, 'eleven_multilingual_v2');
  assert.deepEqual(out.words, [{ text: 'Hi', start: 0, end: 0.2 }]);
});
