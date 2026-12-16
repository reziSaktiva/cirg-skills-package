import { connectHint } from '../services.mjs';

// The story's voice-over: the approved script read by a voice tool (ElevenLabs or Fish Audio), with the time of
// every spoken word, turned into the story's word-by-word subtitles. Plain fetch, no SDK, so a vendor can be swapped
// by adding one function here.

// ElevenLabs won the team's listening test (December 2026) against Fish Audio on the same script and cut.
export const DEFAULT_VOICE_TOOL = 'elevenlabs';

export const VOICE_TOOLS = {
  elevenlabs: { name: 'ElevenLabs', key: 'ELEVENLABS_API_KEY', voice: 'ELEVENLABS_VOICE_ID', model: 'ELEVENLABS_MODEL', defaultModel: 'eleven_multilingual_v2', keyPage: 'https://elevenlabs.io/app/developers/api-keys' },
  fish: { name: 'Fish Audio', key: 'FISH_AUDIO_API_KEY', voice: 'FISH_AUDIO_VOICE_ID', model: 'FISH_AUDIO_MODEL', defaultModel: 's3-pro', keyPage: 'https://fish.audio/app/api-keys' },
};

async function failure(res, tool) {
  let why = '';
  try { const j = await res.json(); why = j.detail?.message ?? j.detail?.status ?? j.message ?? JSON.stringify(j); } catch { /* not JSON */ }
  if (res.status === 401 || res.status === 403) return new Error(`${tool} refused the API key (${res.status}). Check it in .env. ${why}`.trim());
  if (res.status === 402) return new Error(`${tool} has no credit left (402). ${why}`.trim());
  return new Error(`${tool} failed (${res.status}). ${why}`.trim());
}

/** ElevenLabs times each character; the words are the runs of characters between spaces. */
export function wordsFromCharacters(a) {
  const words = [];
  let cur = null;
  a.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) { if (cur) words.push(cur); cur = null; return; }
    if (!cur) cur = { text: '', start: a.character_start_times_seconds[i], end: 0 };
    cur.text += ch;
    cur.end = a.character_end_times_seconds[i];
  });
  if (cur) words.push(cur);
  return words;
}

async function elevenlabs(text, { key, voice, model, fetchImpl = fetch }) {
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}/with-timestamps?output_format=mp3_44100_128`;
  const res = await fetchImpl(url, { method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify({ text, model_id: model }) });
  if (!res.ok) throw await failure(res, 'ElevenLabs');
  const j = await res.json();
  const a = j.alignment ?? j.normalized_alignment;
  if (!a) throw new Error('ElevenLabs sent no word timings back.');
  return { audio: Buffer.from(j.audio_base64, 'base64'), words: wordsFromCharacters(a) };
}

/** Fish Audio streams events: audio pieces plus, per piece, word times relative to that piece. */
export function parseFishEvents(body) {
  const pieces = new Map();
  for (const line of body.split(/\r?\n/)) {
    if (!line.startsWith('data:')) continue;
    const raw = line.slice(5).trim();
    if (!raw || raw === '[DONE]') continue;
    const e = JSON.parse(raw);
    const seq = e.chunk_seq ?? pieces.size;
    const p = pieces.get(seq) ?? { audio: [], offset: e.chunk_audio_offset_sec ?? 0, segments: null };
    if (e.audio_base64) p.audio.push(Buffer.from(e.audio_base64, 'base64'));
    if (e.alignment?.segments) p.segments = e.alignment.segments;
    if (e.chunk_audio_offset_sec !== undefined) p.offset = e.chunk_audio_offset_sec;
    pieces.set(seq, p);
  }
  const order = [...pieces.keys()].sort((a, b) => a - b).map((k) => pieces.get(k));
  const words = order.flatMap((p) => (p.segments ?? []).filter((s) => s.text.trim()).map((s) => ({ text: s.text.trim(), start: s.start + p.offset, end: s.end + p.offset })));
  return { audio: Buffer.concat(order.flatMap((p) => p.audio)), words };
}

async function fish(text, { key, voice, model, fetchImpl = fetch }) {
  const res = await fetchImpl('https://api.fish.audio/v1/tts/stream/with-timestamp', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', model },
    body: JSON.stringify({ text, reference_id: voice || undefined, format: 'mp3', mp3_bitrate: 192, language: 'en' }),
  });
  if (!res.ok) throw await failure(res, 'Fish Audio');
  const out = parseFishEvents(await res.text());
  if (!out.audio.length) throw new Error('Fish Audio sent no audio back.');
  if (!out.words.length) throw new Error('Fish Audio sent no word timings back.');
  return out;
}

const CALL = { elevenlabs, fish };

// ElevenLabs is connected through the setup form, so the error points there (the values are never typed by hand).
const connectError = (what) => `No ElevenLabs ${what} (ELEVENLABS_${what === 'key' ? 'API_KEY' : 'VOICE_ID'}). ${connectHint('elevenlabs')}`;

/** Reads `text` with the tool named in `tool`, using the key, voice and model from env. Returns { audio, words, model }. */
export async function speak(tool, text, env, opts = {}) {
  const t = VOICE_TOOLS[tool];
  if (!t) throw new Error(`Unknown voice tool "${tool}". Use ${Object.keys(VOICE_TOOLS).join(' or ')}.`);
  const key = env[t.key];
  if (!key) throw new Error(tool === 'elevenlabs' ? connectError('key') : `No ${t.name} key: put ${t.key}= in .env (make one at ${t.keyPage}).`);
  const voice = env[t.voice];
  if (!voice && tool === 'elevenlabs') throw new Error(connectError('voice'));
  const model = env[t.model] || t.defaultModel;
  return { ...(await CALL[tool](text, { key, voice, model, ...opts })), model };
}

const plain = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Puts the voice tool's word times on the script's own words, so the subtitles show "360" even when the tool
 * spelled it "three hundred sixty". Walks both lists; a script word with no exact match takes the tool's words up
 * to the next one that matches.
 */
/** The script's words as the subtitles count them: a lone ".", ",", ";", ":", "!" or "?" is not a word. */
export const scriptWords = (script) => script.split(/\s+/).filter((w) => /[^.,;:!?]/.test(w));

export function alignWords(script, spoken) {
  const words = scriptWords(script);
  const out = [];
  let j = 0;
  for (let i = 0; i < words.length; i++) {
    if (j >= spoken.length) break;
    if (plain(words[i]) === plain(spoken[j].text)) { out.push({ text: words[i], start: spoken[j].start, end: spoken[j].end }); j++; continue; }
    const next = words[i + 1] ? plain(words[i + 1]) : null;
    let k = j + 1;
    if (next) while (k < spoken.length && k < j + 8 && plain(spoken[k].text) !== next) k++;
    if (!next) k = spoken.length; // the last script word takes the rest of what was spoken
    else if (k >= spoken.length || k >= j + 8) k = j + 1;
    out.push({ text: words[i], start: spoken[j].start, end: spoken[k - 1].end });
    j = k;
  }
  return out;
}

export const SUBTITLE = { maxWords: 3, pause: 0.35, hold: 0.25 };

/**
 * Word-by-word subtitles in the team's style: up to three words on screen, a new group after a sentence or comma
 * or a pause, and one caption per spoken word with that word in yellow.
 */
export function subtitleCaptions(words, { offset = 0 } = {}) {
  const groups = [];
  let g = [];
  words.forEach((w, i) => {
    g.push(w);
    const next = words[i + 1];
    if (!next || g.length >= SUBTITLE.maxWords || /[.,!?;:]$/.test(w.text) || next.start - w.end > SUBTITLE.pause) { groups.push(g); g = []; }
  });
  const r = (x) => Math.round(x * 100) / 100;
  const caps = [];
  groups.forEach((grp, gi) => {
    const text = grp.map((w) => w.text.replace(/[.,;:]$/, '')).join(' ');
    const after = groups[gi + 1]?.[0].start;
    const last = Math.min(grp.at(-1).end + SUBTITLE.hold, after ?? Infinity);
    grp.forEach((w, i) => {
      const end = i < grp.length - 1 ? grp[i + 1].start : last;
      if (end > w.start) caps.push({ start: r(w.start + offset), end: r(end + offset), text, style: 'subtitle', highlight: i });
    });
  });
  return caps;
}
