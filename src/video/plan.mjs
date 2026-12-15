import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { probe } from './ffmpeg.mjs';

export const VIDEO_EXT = /\.(mp4|mov|m4v|mkv|webm|avi)$/i;
export const ANGLES = ['side', 'top'];
// clipSound: keep the raw clips' own sound (the reel does; the story will get a voice-over instead).
export const OUTPUTS = { reel: { maxSeconds: 59, clipSound: true }, story: { maxSeconds: 30, clipSound: false } };
export const MUSIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/cirg-create-short-videos/assets/music');
export const SFX_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/cirg-create-short-videos/assets/sfx');
export const MUSIC_EXT = /\.(m4a|mp3|aac|wav|mp4)$/i;
export const DEFAULT_MUSIC_LUFS = -24; // the music bed of the team's reel, under the clips' own sound
export const VOICEOVER_MUSIC_LUFS = -30; // under a voice-over
/** A voice-over the team recorded, kept in the recipe's footage folder next to side/ and top/. */
export const VOICEOVER_FILE = /^(voice[- ]?over|vo)([-_ .].*)?\.(m4a|mp3|aac|wav|mov|mp4)$/i;
export const CAPTION_STYLE_NAMES = ['step', 'label', 'subtitle'];
/** A segment keeps its clip's own sound unless it says `sound: false`. */
export const keepsSound = (seg) => seg.sound !== false;

export const listMusic = () => (fs.existsSync(MUSIC_DIR) ? fs.readdirSync(MUSIC_DIR).filter((f) => MUSIC_EXT.test(f)).sort(natural) : []);
export const listSfx = () => (fs.existsSync(SFX_DIR) ? fs.readdirSync(SFX_DIR).filter((f) => MUSIC_EXT.test(f)).sort(natural) : []);
export const findVoiceovers = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => VOICEOVER_FILE.test(f)).sort(natural) : []);
export const OUT = { width: 1080, height: 1920, fps: 30 };

const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
export { slugify } from '../paths.mjs';
import { slugify } from '../paths.mjs';

export const listClips = (dir) =>
  fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => VIDEO_EXT.test(f) && !f.startsWith('.')).sort(natural) : [];

const hasFootage = (dir) => ANGLES.some((a) => listClips(path.join(dir, a)).length);

/** One recipe if the folder has side/ or top/ clips; otherwise one per subfolder that does. */
export function findFootageFolders(dir) {
  if (hasFootage(dir)) return [dir];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && hasFootage(path.join(dir, e.name)))
    .map((e) => path.join(dir, e.name))
    .sort(natural);
}

/** Subfolders next to side/ and top/ that hold clips but are neither: the agent must ask what they are. */
export function strayClipFolders(dir) {
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !ANGLES.includes(e.name) && listClips(path.join(dir, e.name)).length)
    .map((e) => e.name);
}

const GENERIC_FOLDER = /^(raw|footage|video|videos|clips|source|originals?|camera)$/i;

/** Recipe name from a footage folder. A generic name like RAW or Videos is skipped in favour of the folder above it. */
export function recipeSlug(folder) {
  let dir = path.resolve(folder);
  while (GENERIC_FOLDER.test(path.basename(dir)) && path.dirname(dir) !== dir) dir = path.dirname(dir);
  return slugify(path.basename(dir));
}

/** Files copied or downloaded together share a copy time, so recording order is only trusted when the times are clearly spread out. */
const TIME_SPREAD_MS = 60 * 1000;

export async function buildPlan(folder, cwd, slug = recipeSlug(folder)) {
  const clips = [];
  const notes = [];
  for (const angle of ANGLES) {
    const names = listClips(path.join(folder, angle));
    const probed = [];
    for (const file of names) probed.push({ angle, file, ...(await probe(path.join(folder, angle, file))) });
    // The recording time written inside the file is trusted; file times are only a fallback because copying resets them.
    const real = probed.every((c) => c.recordedAt) && (probed.length < 2 || new Set(probed.map((c) => c.recordedAt)).size > 1);
    const times = new Map(probed.map((c) => [c.file, real ? Date.parse(c.recordedAt) : fs.statSync(path.join(folder, angle, c.file)).mtimeMs]));
    const byTime = [...names].sort((a, b) => times.get(a) - times.get(b));
    const spread = names.length ? Math.max(...times.values()) - Math.min(...times.values()) : 0;
    if (names.length > 1 && (real || spread > TIME_SPREAD_MS) && names.join('|') !== byTime.join('|')) {
      notes.push(`${angle}/: filename order and recording-time order differ. Clips are listed by filename. Check the order before cutting.`);
    }
    clips.push(...probed);
  }
  const missingAngle = ANGLES.filter((a) => !clips.some((c) => c.angle === a));
  if (missingAngle.length) notes.push(`No clips in ${missingAngle.join(' and ')}/. Cuts can only use the other angle.`);
  if (clips.some((c) => c.hasAudio)) notes.push('Some clips have sound. The reel keeps it (segments sped up more than 2x are muted); the story drops it.');
  const outputs = {};
  for (const [name, o] of Object.entries(OUTPUTS)) outputs[name] = { maxSeconds: o.maxSeconds, segments: [], captions: [], music: null, sfx: [] };
  const vo = findVoiceovers(folder);
  outputs.story.voiceover = vo[0] ?? null;
  if (vo.length > 1) notes.push(`More than one voice-over file: ${vo.join(', ')}. The story uses ${vo[0]}; change "voiceover" if that is wrong.`);
  if (!vo.length) notes.push('No voice-over file (like voiceover.m4a) in the footage folder. The story is made without one until it is added.');
  return { recipe: slug, sourceDir: path.relative(cwd, folder) || '.', notes, clips, outputs };
}

const num = (v) => typeof v === 'number' && Number.isFinite(v);

/** Problems that stop a render, as plain sentences. `only` limits which outputs are checked. */
export function validatePlan(plan, only = null) {
  const problems = [];
  if (!plan.outputs || typeof plan.outputs !== 'object') return ['The plan has no outputs section (reel and story with their segments). Put it back or plan again with --force.'];
  for (const [name, o] of Object.entries(plan.outputs)) {
    if (only && !only.includes(name)) continue;
    if (!OUTPUTS[name]) { problems.push(`${name}: unknown output (use reel or story).`); continue; }
    if (!o || typeof o !== 'object') { problems.push(`${name}: must be an object with a segments list.`); continue; }
    let total = 0;
    (o.segments ?? []).forEach((s, i) => {
      const at = `${name} segment ${i + 1}`;
      if (!s || typeof s !== 'object') { problems.push(`${at}: must be an object with angle, file, start and end.`); return; }
      const clip = plan.clips.find((c) => c.angle === s.angle && c.file === s.file);
      if (!clip) { problems.push(`${at}: clip ${s.angle}/${s.file} is not in the plan.`); return; }
      if (!num(s.start) || !num(s.end) || s.start < 0 || s.end <= s.start) { problems.push(`${at}: start and end must be numbers with 0 <= start < end.`); return; }
      if (s.end > clip.duration + 0.05) problems.push(`${at}: end ${s.end}s is past the clip length (${clip.duration}s).`);
      if (s.speed !== undefined && s.speed !== 1) problems.push(`${at}: clips always play at normal speed (the team's rule). Remove "speed" and cut a shorter part of the clip instead.`);
      if (s.steady !== undefined && typeof s.steady !== 'boolean') problems.push(`${at}: steady must be true or false (default false).`);
      if (s.pan != null) {
        const c = s.crop;
        if (!c) problems.push(`${at}: pan needs a crop (where the move starts).`);
        else if (!num(s.pan.left) || !num(s.pan.top) || s.pan.left < 0 || s.pan.top < 0 || s.pan.left + c.width > clip.width || s.pan.top + c.height > clip.height) {
          problems.push(`${at}: pan must keep the crop inside the ${clip.width}x${clip.height} picture.`);
        }
      }
      if (s.crop) {
        const c = s.crop;
        if (![c.left, c.top, c.width, c.height].every(num) || c.left < 0 || c.top < 0 || c.width < 2 || c.height < 2 || c.left + c.width > clip.width || c.top + c.height > clip.height) {
          problems.push(`${at}: crop must be inside the ${clip.width}x${clip.height} picture.`);
        }
      }
      total += s.end - s.start;
    });
    const max = OUTPUTS[name].maxSeconds; // the limit comes from the code, never from the plan file
    if (total > max + 0.05) problems.push(`${name}: total ${total.toFixed(1)}s is over the ${max}s limit.`);
    (o.captions ?? []).forEach((c, i) => {
      const at = `${name} caption ${i + 1}`;
      if (typeof c.text !== 'string' || !c.text.trim()) { problems.push(`${at}: text is empty.`); return; }
      if (c.style !== undefined && !CAPTION_STYLE_NAMES.includes(c.style)) problems.push(`${at}: style must be ${CAPTION_STYLE_NAMES.join(' or ')}.`);
      if (c.prefix !== undefined && (c.style ?? 'step') !== 'label') problems.push(`${at}: prefix only works with style "label".`);
      if (c.highlight !== undefined && (c.style !== 'subtitle' || !Number.isInteger(c.highlight) || c.highlight < 0 || c.highlight >= c.text.split(/\s+/).filter(Boolean).length)) problems.push(`${at}: highlight is the number of the spoken word (from 0) and only works with style "subtitle".`);
      if (c.effect !== undefined && c.effect !== 'zoom-out') problems.push(`${at}: effect must be "zoom-out" (the website on the end card).`);
      if (!num(c.start) || !num(c.end) || c.start < 0 || c.end <= c.start) { problems.push(`${at}: start and end must be numbers with 0 <= start < end.`); return; }
      if (c.end > total + 0.05) problems.push(`${at}: ends at ${c.end}s, after the video ends (${total.toFixed(1)}s).`);
    });
    (o.sfx ?? []).forEach((x, i) => {
      const at = `${name} sound effect ${i + 1}`;
      if (!x || typeof x.file !== 'string' || !listSfx().includes(x.file)) { problems.push(`${at}: "${x?.file}" is not in skills/cirg-create-short-videos/assets/sfx/. See the README there for the list.`); return; }
      if (!num(x.at) || x.at < 0 || x.at >= total) problems.push(`${at}: "at" must be a time in seconds inside the video (0 to ${total.toFixed(1)}).`);
      if (x.volume !== undefined && (!num(x.volume) || x.volume < 0 || x.volume > 2)) problems.push(`${at}: volume must be between 0 and 2 (default 1).`);
    });
    if (o.script !== undefined && (name !== 'story' || typeof o.script !== 'string')) problems.push(`${name}: script is the story's approved voice-over text (a string, story only).`);
    if (o.voiceover !== undefined && o.voiceover !== null) {
      if (name !== 'story') problems.push(`${name}: a voice-over is only for the story.`);
      else if (typeof o.voiceover !== 'string' || !VOICEOVER_FILE.test(o.voiceover)) problems.push(`story: voiceover must be the file name of the voice-over in the footage folder, like voiceover.m4a.`);
    }
    if (o.music !== undefined && o.music !== null) {
      if (typeof o.music !== 'string' || !listMusic().includes(o.music)) problems.push(`${name}: music "${o.music}" is not in skills/cirg-create-short-videos/assets/music/. See the README there for the list.`);
      if (o.musicLoudness !== undefined && (!num(o.musicLoudness) || o.musicLoudness > -10 || o.musicLoudness < -60)) problems.push(`${name}: musicLoudness must be a number between -60 and -10 (default ${o.voiceover ? VOICEOVER_MUSIC_LUFS : DEFAULT_MUSIC_LUFS}).`);
    }
  }
  return problems;
}

export const planDuration = (segments) => (segments ?? []).reduce((t, s) => t + (s.end - s.start), 0);
