import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { probe } from './ffmpeg.mjs';

export const VIDEO_EXT = /\.(mp4|mov|m4v|mkv|webm|avi)$/i;
export const ANGLES = ['side', 'top'];
// clipSound: the reel may play a segment's own sound when it says `sound: true`; the story never does (it has a voice-over).
// The reel limit comes from the team's legacy reels (36s to 96s, longer for recipes with more steps).
// Each output carries its own frame: size in px, frame rate and sound rate (Hz). Everything that cuts, crops, steadies,
// captions or checks a video reads the frame of the output it is making.
const PORTRAIT = { width: 1080, height: 1920, fps: 30, sampleRate: 44100 };
// The full video (ADR 0029): 16:9 at the footage's 59.94fps (`rate` is the exact fraction ffmpeg is given), 48 kHz sound, the
// clips' own sound only (no music or voice-over in version one), no logo. Its limit is 3:30; the 2 to 3 minute target is the skill's.
const LANDSCAPE = { width: 1920, height: 1080, fps: 60000 / 1001, rate: '60000/1001', sampleRate: 48000 };
export const OUTPUTS = {
  reel: { ...PORTRAIT, maxSeconds: 100, clipSound: true },
  story: { ...PORTRAIT, maxSeconds: 30, clipSound: false },
  full: { ...LANDSCAPE, maxSeconds: 210, clipSound: true, onlyClipSound: true, logo: false },
};
/** Whether a picture `area` (the part of `clip` shown) is drawn whole between side bars: a vertical clip in a landscape video, narrower than the frame. */
export const needsSideBars = (area, clip, frame) => frame.width > frame.height && clip.height > clip.width && area.width / area.height < frame.width / frame.height - 0.01;
/** How many pixels of the finished video one pixel of the shown area `area` covers: fitted by width, or by height when drawn whole between side bars. */
export const screenScale = (area, clip, frame) => (needsSideBars(area, clip, frame) ? frame.height / area.height : frame.width / area.width);
/** The frame rate as ffmpeg should be given it: the exact fraction when the output has one (59.94 is 60000/1001). */
export const rateOf = (frame) => frame.rate ?? String(frame.fps);
export const MUSIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/cirg-create-short-videos/assets/music');
export const SFX_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/cirg-create-short-videos/assets/sfx');
export const MUSIC_EXT = /\.(m4a|mp3|aac|wav|mp4)$/i;
export const DEFAULT_MUSIC_LUFS = -24; // the music bed of the team's reels
export const VOICEOVER_MUSIC_LUFS = -28; // under a voice-over, and it dips further while the voice speaks
export const VOICE_LUFS = -16; // every voice-over is levelled to this (the usual loudness of phone video)
export const CLIP_SOUND_LUFS = -24; // a reel the editor wants without music plays its clips' own sound, low and even
/** A voice-over the team recorded, kept in the recipe's footage folder next to side/ and top/. */
export const VOICEOVER_FILE = /^(voice[- ]?over|vo)([-_ .].*)?\.(m4a|mp3|aac|wav|mov|mp4)$/i;
export const CAPTION_STYLE_NAMES = ['step', 'label', 'subtitle', 'clock'];
/**
 * Whether a reel segment plays its clip's own sound. With music (the team's reels are music only) only when it says
 * `sound: true`; on a reel the editor asked to have no music (`music: false`), every segment unless it says `sound: false`.
 */
export const keepsSound = (seg, output = {}) => (output.music === false ? seg.sound !== false : seg.sound === true);
/**
 * The defaults: the reel always has music and no voice-over, the story always has a voice-over and no music. Either is
 * changed only when the editor asks. A video without a voice-over needs music, unless the editor said no music (reel).
 */
export const needsMusic = (name, o) => !OUTPUTS[name]?.onlyClipSound && o.music == null && (name === 'reel' || !o.voiceover);
/**
 * Why the complete video of an output cannot be rendered yet, or null when it can: `{ missing: 'voiceover' | 'music', reason }`
 * (`reason` is the plain sentence to show; callers branch on `missing`). The complete reel needs music and the
 * complete story a voice-over (or `"voiceover": false` and music: the editor chose a story without one), unless the
 * editor chose to go without (`"music": false` on the reel). The full video and the video without sounds never wait.
 */
export function completeBlocker(name, o) {
  if (OUTPUTS[name]?.onlyClipSound) return null;
  if (name === 'story' && typeof o.voiceover !== 'string' && o.voiceover !== false) return { missing: 'voiceover', reason: 'the story has no voice-over yet (make one, or set "voiceover" to false if the editor wants none)' };
  if (needsMusic(name, o)) return { missing: 'music', reason: `the ${name} has no music yet` };
  return null;
}
/** The voice-over file `cirg video voice` writes for an output: the story keeps the old name. */
export const voiceoverName = (name, tool) => (name === 'story' ? `voiceover-${tool}.mp3` : `voiceover-${name}-${tool}.mp3`);
/** How long each half of a swipe lasts: the old part leaves over its last SWIPE_SECONDS, the new one arrives over its first. */
export const SWIPE_SECONDS = 0.2;
/** How far the middle of a rim label must stay from the picture's edges, so the whole label shows. */
export const RIM_MARGIN = 200;
/** Seconds a clock icon (the team's time-skip mark over a wait) may stay on screen. */
export const CLOCK_SECONDS = { min: 0.5, max: 3 };

export const listMusic = () => (fs.existsSync(MUSIC_DIR) ? fs.readdirSync(MUSIC_DIR).filter((f) => MUSIC_EXT.test(f)).sort(natural) : []);
export const listSfx = () => (fs.existsSync(SFX_DIR) ? fs.readdirSync(SFX_DIR).filter((f) => MUSIC_EXT.test(f)).sort(natural) : []);
export const findVoiceovers = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => VOICEOVER_FILE.test(f)).sort(natural) : []);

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
  if (clips.some((c) => c.hasAudio)) notes.push('Some clips have sound. It is muted: the reel plays music only unless a segment says "sound": true, and the story never plays it.');
  const outputs = {};
  for (const [name, o] of Object.entries(OUTPUTS)) outputs[name] = { maxSeconds: o.maxSeconds, segments: [], captions: [], music: null, sfx: [] };
  const vo = findVoiceovers(folder).filter((f) => !/reel/i.test(f)); // a reel's voice-over is never the story's
  outputs.story.voiceover = vo[0] ?? null;
  if (vo.length > 1) notes.push(`More than one voice-over file: ${vo.join(', ')}. The story uses ${vo[0]}; change "voiceover" if that is wrong.`);
  if (!vo.length) notes.push('No voice-over file (like voiceover.m4a) in the footage folder. The story is made without one until it is added.');
  return { recipe: slug, sourceDir: path.relative(cwd, folder) || '.', notes, clips, outputs };
}

const num = (v) => typeof v === 'number' && Number.isFinite(v);

/** Problems that stop a render, as plain sentences. `only` limits which outputs are checked. */
export function validatePlan(plan, only = null) {
  const problems = [];
  if (!plan.outputs || typeof plan.outputs !== 'object') return ['The plan has no outputs section (reel, story and full with their segments). Put it back or plan again with --force.'];
  for (const [name, o] of Object.entries(plan.outputs)) {
    if (only && !only.includes(name)) continue;
    if (!OUTPUTS[name]) { problems.push(`${name}: unknown output (use ${Object.keys(OUTPUTS).join(', ')}).`); continue; }
    if (!o || typeof o !== 'object') { problems.push(`${name}: must be an object with a segments list.`); continue; }
    let total = 0;
    (o.segments ?? []).forEach((s, i) => {
      const at = `${name} segment ${i + 1}`;
      if (!s || typeof s !== 'object') { problems.push(`${at}: must be an object with angle, file, start and end.`); return; }
      const clip = plan.clips.find((c) => c.angle === s.angle && c.file === s.file);
      if (!clip) { problems.push(`${at}: clip ${s.angle}/${s.file} is not in the plan.`); return; }
      if (!num(s.start) || !num(s.end) || s.start < 0 || s.end <= s.start) { problems.push(`${at}: start and end must be numbers with 0 <= start < end.`); return; }
      if (s.end > clip.duration + 0.05) problems.push(`${at}: end ${s.end}s is past the clip length (${clip.duration}s).`);
      if (typeof s.subject !== 'string' || !s.subject.trim()) problems.push(`${at}: name its subject first, the thing the shot must show clearly (for example "carrots pouring into the bowl", "oven dial and red light", "finished plate"), or "empty beat" for the pause before the plate.`);
      if (s.speed !== undefined && s.speed !== 1) problems.push(`${at}: clips always play at normal speed (the team's rule). Remove "speed" and cut a shorter part of the clip instead.`);
      if (s.steady !== undefined && typeof s.steady !== 'boolean') problems.push(`${at}: steady must be true or false (default false).`);
      if (s.sound !== undefined && typeof s.sound !== 'boolean') problems.push(`${at}: sound must be true or false (default false: the clip's own sound is muted).`);
      if (s.transition !== undefined) {
        if (OUTPUTS[name].onlyClipSound) problems.push(`${at}: the ${name} video has hard cuts only (no swipes). Remove "transition".`);
        else if (s.transition !== 'swipe') problems.push(`${at}: transition must be "swipe" (or left out for a hard cut).`);
        else if (i === 0) problems.push(`${at}: the first segment cannot swipe in; put the swipe on the segment after the cut.`);
        else if (s.end - s.start < 2 * SWIPE_SECONDS || (o.segments[i - 1] && o.segments[i - 1].end - o.segments[i - 1].start < 2 * SWIPE_SECONDS)) problems.push(`${at}: a swipe needs this segment and the one before to last at least ${2 * SWIPE_SECONDS}s.`);
      }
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
      if (c.style !== undefined && !CAPTION_STYLE_NAMES.includes(c.style)) problems.push(`${at}: style must be ${CAPTION_STYLE_NAMES.join(' or ')}.`);
      if (c.style !== 'clock' && (typeof c.text !== 'string' || !c.text.trim())) { problems.push(`${at}: text is empty.`); return; }
      if (c.style === 'clock' && (c.text !== undefined || c.effect !== undefined)) problems.push(`${at}: a clock has no text or effect, only start and end.`);
      if (c.style === 'clock' && num(c.start) && num(c.end) && (c.end - c.start < CLOCK_SECONDS.min || c.end - c.start > CLOCK_SECONDS.max)) problems.push(`${at}: a clock stays ${CLOCK_SECONDS.min} to ${CLOCK_SECONDS.max}s (the team's is about 1 to 1.5s).`);
      if (c.prefix !== undefined && (c.style ?? 'step') !== 'label') problems.push(`${at}: prefix only works with style "label".`);
      if (c.rim !== undefined) {
        const r = c.rim;
        if ((c.style ?? 'step') !== 'label') problems.push(`${at}: rim only works with style "label".`);
        else if (!r || ![r.x, r.y, r.radius, r.angle].every(num) || r.radius < 100 || r.angle < -110 || r.angle > 110) problems.push(`${at}: rim needs x, y (the bowl's centre in the 1080x1920 video), radius (100 or more) and angle (-110 to 110 degrees, 0 = top of the bowl; further round, the label reads upside down).`);
        else {
          // The middle of the label must leave room for half a label on each side, or its end runs off the picture.
          const mx = r.x + r.radius * Math.sin((r.angle * Math.PI) / 180);
          const my = r.y - r.radius * Math.cos((r.angle * Math.PI) / 180);
          if (mx < RIM_MARGIN || mx > OUTPUTS[name].width - RIM_MARGIN || my < RIM_MARGIN || my > OUTPUTS[name].height - RIM_MARGIN) problems.push(`${at}: at angle ${r.angle} the label would run off the picture (its middle is at ${Math.round(mx)}, ${Math.round(my)}). Use an angle closer to 0 or a smaller radius.`);
        }
      }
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
    if (o.script !== undefined && o.script !== null && typeof o.script !== 'string') problems.push(`${name}: script is the approved voice-over text, as one string.`);
    if (o.voiceover !== undefined && o.voiceover !== null && o.voiceover !== false && (typeof o.voiceover !== 'string' || !VOICEOVER_FILE.test(o.voiceover))) {
      problems.push(`${name}: voiceover must be the file name of the voice-over in the footage folder, like voiceover.m4a (or false for none).`);
    }
    if (OUTPUTS[name].onlyClipSound) {
      if ((o.captions ?? []).length) problems.push(`${name}: the ${name} video has no captions in version one. Remove "captions".`);
      if ((o.sfx ?? []).length) problems.push(`${name}: the ${name} video has no sound effects in version one. Remove "sfx".`);
      if (o.music || o.voiceover) problems.push(`${name}: version one has the clips' own sound only, no music or voice-over. Remove "music" and "voiceover".`);
    } else if (o.music === false) {
      if (name !== 'reel') problems.push(`${name}: music false (no music, the clips' own sound instead) is only for the reel. Leave music out or null for no music.`);
    } else if (o.music !== undefined && o.music !== null) {
      if (typeof o.music !== 'string' || !listMusic().includes(o.music)) problems.push(`${name}: music "${o.music}" is not in skills/cirg-create-short-videos/assets/music/. See the README there for the list.`);
      if (o.musicLoudness !== undefined && o.musicLoudness !== null && (!num(o.musicLoudness) || o.musicLoudness > -10 || o.musicLoudness < -60)) problems.push(`${name}: musicLoudness must be a number between -60 and -10 (default ${o.voiceover ? VOICEOVER_MUSIC_LUFS : DEFAULT_MUSIC_LUFS}).`);
    }
  }
  return problems;
}

export const planDuration = (segments) => (segments ?? []).reduce((t, s) => t + (s.end - s.start), 0);
