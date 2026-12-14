import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { probe, runFfmpeg } from './ffmpeg.mjs';
import { DEFAULT_MUSIC_LUFS, MUSIC_DIR, SFX_DIR, OUT, OUTPUTS, keepsSound } from './plan.mjs';
import { renderCaption } from './captions.mjs';

const even = (n) => Math.max(2, Math.floor(n / 2) * 2);

/** The picture area to keep: the given crop, or the largest centred 9:16 area. */
export function resolveCrop(crop, width, height) {
  if (crop) return { left: Math.round(crop.left), top: Math.round(crop.top), width: even(crop.width), height: even(crop.height) };
  const target = OUT.width / OUT.height;
  const w = width / height > target ? even(height * target) : even(width);
  const h = width / height > target ? even(height) : even(width / target);
  return { left: Math.floor((width - w) / 2), top: Math.floor((height - h) / 2), width: w, height: h };
}

/** Whole frames only, rounded down, so a part is never longer than planned and the joined video stays under its cap. */
export const segmentFrames = (seg) => Math.max(1, Math.floor(((seg.end - seg.start) / (seg.speed ?? 1)) * OUT.fps + 1e-6));

export function segmentArgs(seg, clip, srcFile, outFile) {
  const c = resolveCrop(seg.crop, clip.width, clip.height);
  const speed = seg.speed ?? 1;
  const vf = [
    `crop=${c.width}:${c.height}:${c.left}:${c.top}`,
    `scale=${OUT.width}:${OUT.height}:flags=lanczos`,
    `setsar=1`,
    `fps=${OUT.fps}`,
    `setpts=(PTS-STARTPTS)/${speed}`,
    'format=yuv420p',
  ].join(',');
  const frames = segmentFrames(seg);
  return ['-y', '-ss', String(seg.start), '-t', String(seg.end - seg.start), '-i', srcFile, '-an', '-vf', vf, '-frames:v', String(frames),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', String(OUT.fps), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile];
}

const SR = 44100;
const tail = (r) => r.stderr.trim().split('\n').slice(-2).join(' ');

/** atempo takes 0.5 to 100 only; speeds below that are chained. */
const tempo = (speed) => (speed === 1 ? '' : `atempo=${speed},`);

/**
 * The sound track for one output as an AAC file: each segment's own sound (silence where it is muted), joined,
 * with the chosen music under it, the story's voice-over and any sound effects on top. Returns null when there is none.
 */
export async function buildAudio(plan, name, sourceRoot, tmp, seconds) {
  const o = plan.outputs[name];
  const segs = o.segments;
  const wantClips = OUTPUTS[name].clipSound;
  const inputs = [];
  const chains = [];
  const labels = [];
  let heard = 0;
  segs.forEach((s, i) => {
    const clip = plan.clips.find((c) => c.angle === s.angle && c.file === s.file);
    const dur = segmentFrames(s) / OUT.fps;
    if (wantClips && clip.hasAudio && keepsSound(s)) {
      inputs.push('-ss', String(s.start), '-t', String(s.end - s.start), '-i', path.join(sourceRoot, s.angle, s.file));
      chains.push(`[${inputs.filter((a) => a === '-i').length - 1}:a]aresample=${SR},aformat=channel_layouts=stereo,${tempo(s.speed ?? 1)}asetpts=PTS-STARTPTS,apad=whole_dur=${dur},atrim=0:${dur},asetpts=PTS-STARTPTS[s${i}]`);
      heard++;
    } else {
      chains.push(`anullsrc=r=${SR}:cl=stereo,atrim=0:${dur},asetpts=PTS-STARTPTS[s${i}]`);
    }
    labels.push(`[s${i}]`);
  });
  const sfx = o.sfx ?? [];
  if (!heard && !o.music && !o.voiceover && !sfx.length) return null;
  const parts = heard ? [...chains] : []; // silent segments are only needed to space out clip sound
  const layers = [];
  const nextInput = () => inputs.filter((a) => a === '-i').length;
  const fit = `aresample=${SR},aformat=channel_layouts=stereo`;
  const pad = `apad=whole_dur=${seconds},atrim=0:${seconds},asetpts=PTS-STARTPTS`; // every layer runs the whole video
  if (heard) { parts.push(`${labels.join('')}concat=n=${segs.length}:v=0:a=1,${pad}[clips]`); layers.push('[clips]'); }
  if (o.music) {
    const mIdx = nextInput();
    inputs.push('-stream_loop', '-1', '-i', path.join(MUSIC_DIR, o.music));
    const fade = Math.min(2, seconds / 4);
    parts.push(`[${mIdx}:a]${fit},atrim=0:${seconds},asetpts=PTS-STARTPTS,loudnorm=I=${o.musicLoudness ?? DEFAULT_MUSIC_LUFS}:TP=-3:LRA=11,afade=t=in:st=0:d=1,afade=t=out:st=${(seconds - fade).toFixed(3)}:d=${fade.toFixed(3)},${pad}[music]`);
    layers.push('[music]');
  }
  if (o.voiceover) {
    const vIdx = nextInput();
    inputs.push('-i', path.join(sourceRoot, o.voiceover));
    parts.push(`[${vIdx}:a]${fit},${pad}[vo]`);
    layers.push('[vo]');
  }
  sfx.forEach((x, i) => {
    const sIdx = nextInput();
    const ms = Math.round(x.at * 1000);
    inputs.push('-i', path.join(SFX_DIR, x.file));
    parts.push(`[${sIdx}:a]${fit},volume=${x.volume ?? 1},adelay=${ms}|${ms},${pad}[fx${i}]`);
    layers.push(`[fx${i}]`);
  });
  let last = layers[0];
  if (layers.length > 1) { parts.push(`${layers.join('')}amix=inputs=${layers.length}:duration=first:normalize=0,alimiter=limit=0.9[mix]`); last = '[mix]'; }
  const file = path.join(tmp, 'audio.m4a');
  const r = await runFfmpeg(['-y', ...inputs, '-filter_complex', parts.join(';'), '-map', last, '-t', String(seconds), '-c:a', 'aac', '-b:a', '192k', file]);
  if (r.code !== 0) throw new Error(`ffmpeg failed building the ${name} sound: ${tail(r)}`);
  return file;
}

/**
 * Renders one output (reel or story) from its segments. Returns the written file. With `clipsDir`, the cut and
 * scaled parts the video was joined from are kept there (part-001.mp4, ...), for the version's assets. `fonts`: the
 * caption fonts from captionFonts() (default: the bundled font).
 */
export async function renderOutput(plan, name, sourceRoot, outFile, { clipsDir = null, fonts } = {}) {
  const o = plan.outputs[name];
  const segs = o.segments;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-video-'));
  try {
    const parts = [];
    for (const [i, s] of segs.entries()) {
      const clip = plan.clips.find((c) => c.angle === s.angle && c.file === s.file);
      const part = path.join(tmp, `part-${String(i).padStart(3, '0')}.mp4`);
      const r = await runFfmpeg(segmentArgs(s, clip, path.join(sourceRoot, s.angle, s.file), part));
      if (r.code !== 0) throw new Error(`ffmpeg failed on ${name} segment ${i + 1} (${s.angle}/${s.file}): ${tail(r)}`);
      parts.push(part);
    }
    const list = path.join(tmp, 'list.txt');
    fs.writeFileSync(list, parts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'));
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    const joined = path.join(tmp, 'joined.mp4');
    const r = await runFfmpeg(['-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', joined]);
    if (r.code !== 0) throw new Error(`ffmpeg failed joining ${name}: ${tail(r)}`);
    const seconds = Math.round((segs.reduce((t, s) => t + segmentFrames(s), 0) / OUT.fps) * 1000) / 1000;

    const audio = await buildAudio(plan, name, sourceRoot, tmp, seconds);
    const captions = o.captions ?? [];
    if (!audio && !captions.length) fs.copyFileSync(joined, outFile);
    else {
      const args = ['-y', '-i', joined];
      const graph = [];
      let v = '0:v';
      for (const [i, c] of captions.entries()) {
        const img = await renderCaption(c, fonts);
        const file = path.join(tmp, `caption-${i}.png`);
        fs.writeFileSync(file, img.png);
        args.push('-i', file);
        graph.push(`[${v}][${i + 1}:v]overlay=${img.left}:${img.top}:enable='between(t,${c.start},${c.end})'[v${i}]`);
        v = `v${i}`;
      }
      if (audio) args.push('-i', audio);
      if (graph.length) args.push('-filter_complex', graph.join(';'), '-map', `[${v}]`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(OUT.fps));
      else args.push('-map', '0:v', '-c:v', 'copy');
      if (audio) args.push('-map', `${captions.length + 1}:a`, '-c:a', 'copy', '-shortest');
      args.push('-movflags', '+faststart', outFile);
      const f = await runFfmpeg(args);
      if (f.code !== 0) throw new Error(`ffmpeg failed adding captions or sound to ${name}: ${tail(f)}`);
    }
    const made = await probe(outFile);
    if (made.duration > OUTPUTS[name].maxSeconds + 0.02) {
      fs.rmSync(outFile, { force: true });
      throw new Error(`${name} came out ${made.duration}s, over the ${OUTPUTS[name].maxSeconds}s limit. Shorten some segments in the plan.`);
    }
    if (clipsDir) {
      fs.mkdirSync(clipsDir, { recursive: true });
      parts.forEach((p, i) => fs.copyFileSync(p, path.join(clipsDir, `part-${String(i + 1).padStart(3, '0')}.mp4`)));
    }
    return outFile;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** One contact sheet per clip (a tile every `interval` seconds, 6 per row) and the scene-change times. */
export async function clipSheet(srcFile, clip, outFile, { scenes: findScenes = true } = {}) {
  const interval = Math.max(2, Math.ceil(clip.duration / 60));
  const rows = Math.max(1, Math.ceil(clip.duration / interval / 6));
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const r = await runFfmpeg(['-y', '-i', srcFile, '-an', '-vf', `fps=1/${interval},scale=180:-2,tile=6x${rows}`, '-frames:v', '1', '-q:v', '4', outFile]);
  if (r.code !== 0) throw new Error(`Could not make a contact sheet for ${srcFile}`);
  if (!findScenes) return { interval, scenes: [] };
  const s = await runFfmpeg(['-i', srcFile, '-an', '-vf', "scale=320:-2,select='gt(scene,0.3)',showinfo", '-f', 'null', '-']);
  const scenes = [...s.stderr.matchAll(/pts_time:(\d+(?:\.\d+)?)/g)].map((m) => Math.round(Number(m[1]) * 10) / 10);
  return { interval, scenes };
}
