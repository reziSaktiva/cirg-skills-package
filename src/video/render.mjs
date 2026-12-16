import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { probe, runFfmpeg } from './ffmpeg.mjs';
import { DEFAULT_MUSIC_LUFS, VOICEOVER_MUSIC_LUFS, MUSIC_DIR, SFX_DIR, OUT, OUTPUTS, SWIPE_SECONDS, keepsSound } from './plan.mjs';
import { renderCaption, renderClock } from './captions.mjs';
import { renderLogo } from './logo.mjs';

// The team's end card: the website starts this much larger and eases down to its size, as in their reel.
export const ZOOM_OUT = { from: 1.3, seconds: 1 };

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
export const segmentFrames = (seg) => Math.max(1, Math.floor((seg.end - seg.start) * OUT.fps + 1e-6));

// The team's look, on every part: a little more contrast and colour and a light sharpen, so the food reads clearly.
// The brightness part is automatic: gammaFor() lifts a dim part and tones down a bright one, within these bounds, so
// a black air fryer stays black.
export const GRADE = { contrast: 1.08, saturation: 1.2, sharpen: 0.5, targetLuma: 115, gamma: { min: 0.95, max: 1.15 } };

/** The gamma that brings a part's average brightness (YAVG, 0 to 255) toward GRADE.targetLuma, within GRADE.gamma. */
export function gammaFor(yavg) {
  if (!(yavg > 1 && yavg < 254)) return 1;
  const g = Math.log(yavg / 255) / Math.log(GRADE.targetLuma / 255);
  return Math.round(Math.min(GRADE.gamma.max, Math.max(GRADE.gamma.min, g)) * 1000) / 1000;
}

// The stabiliser, only on segments with `steady: true` (the team steadies its hand-held hero shots, never a tripod shot).
// Gentle: it averages the camera path over 10 frames each side, moves or turns a frame at most a little, and zooms in a
// fixed 8% (the team's steadied shots are about 10% in) so a moved frame never shows an edge.
const STAB = { smoothing: 10, maxshift: 20, maxangle: 0.02, zoom: 8 };

/**
 * The crop of one part. With `pan` ({ left, top }: where the crop ends), the crop slides there in a straight line over
 * the part, like the team's slow move across the plate at the end of the reel.
 */
export function cropFilter(seg, clip) {
  const c = resolveCrop(seg.crop, clip.width, clip.height);
  if (!seg.pan) return `crop=${c.width}:${c.height}:${c.left}:${c.top}`;
  const d = seg.end - seg.start;
  const at = (a, b) => (a === b ? String(a) : `'${a}+(${b - a})*min(1\\,t/${d})'`);
  return `crop=${c.width}:${c.height}:${at(c.left, Math.round(seg.pan.left))}:${at(c.top, Math.round(seg.pan.top))}`;
}

// The team's whip pan between two parts: the picture slides left with a sideways blur, the old part leaving over its
// last SWIPE_SECONDS and the new one arriving over its first. The part is laid between two mirrored copies of itself,
// so a sliding frame never shows an empty edge, and a 1080-wide window moves across them.
export const SWIPE = { blur: 40 };

/**
 * The filters that slide a part in (`swipeIn`: the segment says transition "swipe") and/or out (`swipeOut`: the next
 * segment does) over `seconds` (the part's length). Empty when it does neither.
 */
export function swipeFilter(seconds, { swipeIn = false, swipeOut = false } = {}) {
  if (!swipeIn && !swipeOut) return [];
  const W = OUT.width;
  const D = SWIPE_SECONDS;
  const leave = Math.round((seconds - D) * 1000) / 1000;
  const out = Math.round((D - 1 / OUT.fps) * 1000) / 1000; // the last frame is at seconds - 1/fps: it must be fully slid
  const x = [`${W}`];
  if (swipeIn) x.push(`-if(lt(t\,${D})\,${W}*pow(1-t/${D}\,2)\,0)`);
  if (swipeOut) x.push(`+if(gt(t\,${leave})\,${W}*pow(min(1\,(t-${leave})/${out})\,2)\,0)`);
  const when = [...(swipeIn ? [`lt(t\,${D})`] : []), ...(swipeOut ? [`gt(t\,${leave})`] : [])].join('+');
  return [`split=3[sw_a][sw_b][sw_c];[sw_b]hflip[sw_l];[sw_c]hflip[sw_r];[sw_l][sw_a][sw_r]hstack=inputs=3`,
    `crop=${W}:${OUT.height}:'${x.join('')}':0`, `avgblur=sizeX=${SWIPE.blur}:sizeY=1:enable='${when}'`];
}

/** A path for an ffmpeg filter option: forward slashes, colons escaped. */
const filterPath = (p) => p.replace(/\\/g, '/').replace(/:/g, '\\:');

/**
 * The ffmpeg arguments that cut, steady, grade and scale one part. `look`: { gamma, trf } from measurePart() (the
 * stabiliser's motion file); without it the part is only graded. `swipeOut`: the next part swipes in, so this one
 * slides out at its end.
 */
export function segmentArgs(seg, clip, srcFile, outFile, look = {}, { swipeOut = false } = {}) {
  const frames = segmentFrames(seg);
  const vf = [
    cropFilter(seg, clip),
    ...(look.trf ? [`vidstabtransform=input='${filterPath(look.trf)}':smoothing=${STAB.smoothing}:maxshift=${STAB.maxshift}:maxangle=${STAB.maxangle}:optzoom=0:zoom=${STAB.zoom}:interpol=bicubic`] : []),
    `scale=${OUT.width}:${OUT.height}:flags=lanczos`,
    `setsar=1`,
    `eq=contrast=${GRADE.contrast}:saturation=${GRADE.saturation}:gamma=${look.gamma ?? 1}`,
    `cas=strength=${GRADE.sharpen}`,
    `fps=${OUT.fps}`,
    'setpts=PTS-STARTPTS',
    ...swipeFilter(frames / OUT.fps, { swipeIn: seg.transition === 'swipe', swipeOut }),
    'format=yuv420p',
  ].join(',');
  return ['-y', '-ss', String(seg.start), '-t', String(seg.end - seg.start), '-i', srcFile, '-an', '-vf', vf, '-frames:v', String(frames),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', String(OUT.fps), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile];
}

/**
 * Reads one part once: its average brightness (for the gamma) and, only when the segment has `steady: true`, its
 * camera motion (for the stabiliser). Most of the team's shots are on a tripod and are left as filmed.
 */
export async function measurePart(seg, clip, srcFile, trf) {
  const c = resolveCrop(seg.crop, clip.width, clip.height);
  const detect = seg.steady ? `vidstabdetect=shakiness=5:accuracy=15:result='${filterPath(trf)}',` : '';
  const vf = `crop=${c.width}:${c.height}:${c.left}:${c.top},${detect}scale=160:-2,signalstats,metadata=print:key=lavfi.signalstats.YAVG`;
  const r = await runFfmpeg(['-ss', String(seg.start), '-t', String(seg.end - seg.start), '-i', srcFile, '-an', '-vf', vf, '-f', 'null', '-']);
  if (r.code !== 0) return { gamma: 1 }; // grade it plainly rather than fail the video
  const ys = [...r.stderr.matchAll(/YAVG=(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
  return { gamma: gammaFor(ys.reduce((a, b) => a + b, 0) / (ys.length || 1)), trf: seg.steady && fs.existsSync(trf) ? trf : undefined };
}

const SR = 44100;
const tail = (r) => r.stderr.trim().split('\n').slice(-2).join(' ');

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
      chains.push(`[${inputs.filter((a) => a === '-i').length - 1}:a]aresample=${SR},aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS,apad=whole_dur=${dur},atrim=0:${dur},asetpts=PTS-STARTPTS[s${i}]`);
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
    parts.push(`[${mIdx}:a]${fit},atrim=0:${seconds},asetpts=PTS-STARTPTS,loudnorm=I=${o.musicLoudness ?? (o.voiceover ? VOICEOVER_MUSIC_LUFS : DEFAULT_MUSIC_LUFS)}:TP=-3:LRA=11,afade=t=in:st=0:d=1,afade=t=out:st=${(seconds - fade).toFixed(3)}:d=${fade.toFixed(3)},${pad}[music]`);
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
      const src = path.join(sourceRoot, s.angle, s.file);
      const look = await measurePart(s, clip, src, path.join(tmp, `part-${String(i).padStart(3, '0')}.trf`));
      const r = await runFfmpeg(segmentArgs(s, clip, src, part, look, { swipeOut: segs[i + 1]?.transition === 'swipe' }));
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
    const args = ['-y', '-i', joined];
    const graph = [];
    let v = '0:v';
    let inputs = 1;
    const logo = await renderLogo();
    fs.writeFileSync(path.join(tmp, 'logo.png'), logo.png);
    args.push('-i', path.join(tmp, 'logo.png'));
    graph.push(`[${v}][${inputs}:v]overlay=${logo.left}:${logo.top}[logo]`);
    v = 'logo';
    inputs++;
    for (const [i, c] of captions.entries()) {
      if (c.style === 'clock') {
        // An animated icon: one picture per frame, shifted to its start time, shown only while it lasts.
        const clock = await renderClock(c.end - c.start);
        const dir = path.join(tmp, `clock-${i}`);
        fs.mkdirSync(dir);
        clock.frames.forEach((png, k) => fs.writeFileSync(path.join(dir, `f-${String(k).padStart(4, '0')}.png`), png));
        args.push('-framerate', String(OUT.fps), '-start_number', '0', '-i', path.join(dir, 'f-%04d.png'));
        graph.push(`[${inputs}:v]format=rgba,setpts=PTS+${c.start}/TB[k${i}]`);
        graph.push(`[${v}][k${i}]overlay=${clock.left}:${clock.top}:eof_action=pass:enable='between(t,${c.start},${c.end})'[v${i}]`);
        v = `v${i}`;
        inputs++;
        continue;
      }
      const img = await renderCaption(c, fonts);
      const file = path.join(tmp, `caption-${i}.png`);
      fs.writeFileSync(file, img.png);
      const on = `enable='between(t,${c.start},${c.end})'`;
      if (c.effect === 'zoom-out') {
        // Starts ZOOM_OUT.from times its size and eases down to it over ZOOM_OUT.seconds, centred on its place.
        const z = `(1+${ZOOM_OUT.from - 1}*pow(max(0,1-t/${ZOOM_OUT.seconds}),2))`;
        args.push('-loop', '1', '-framerate', String(OUT.fps), '-t', String(c.end - c.start), '-i', file);
        graph.push(`[${inputs}:v]format=rgba,scale=w='trunc(iw*${z}/2)*2':h='trunc(ih*${z}/2)*2':eval=frame,setpts=PTS+${c.start}/TB[z${i}]`);
        graph.push(`[${v}][z${i}]overlay=x='${img.left + img.width / 2}-w/2':y='${img.top + img.height / 2}-h/2':eval=frame:${on}[v${i}]`);
      } else {
        args.push('-i', file);
        graph.push(`[${v}][${inputs}:v]overlay=${img.left}:${img.top}:${on}[v${i}]`);
      }
      v = `v${i}`;
      inputs++;
    }
    if (audio) args.push('-i', audio);
    args.push('-filter_complex', graph.join(';'), '-map', `[${v}]`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(OUT.fps));
    if (audio) args.push('-map', `${inputs}:a`, '-c:a', 'copy', '-shortest');
    args.push('-t', String(seconds), '-movflags', '+faststart', outFile);
    const f = await runFfmpeg(args);
    if (f.code !== 0) throw new Error(`ffmpeg failed adding the logo, captions or sound to ${name}: ${tail(f)}`);
    const made = await probe(outFile);
    if (made.duration > OUTPUTS[name].maxSeconds + 0.02) {
      fs.rmSync(outFile, { force: true });
      throw new Error(`${name} came out ${made.duration}s, over the ${OUTPUTS[name].maxSeconds}s limit. Shorten some segments in the plan.`);
    }
    if (made.width !== OUT.width || made.height !== OUT.height) {
      fs.rmSync(outFile, { force: true });
      throw new Error(`${name} came out ${made.width}x${made.height}, not full HD (${OUT.width}x${OUT.height}).`);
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

/**
 * One picture from the middle of each segment of a finished video, 6 per row, so every part can be checked against its
 * subject (the normal sheet's picture every 2s skips the short ones). Returns the parts in tile order.
 */
export async function partsSheet(videoFile, segments, outFile) {
  let frame = 0;
  const parts = segments.map((s, i) => {
    const n = segmentFrames(s);
    const mid = frame + Math.floor(n / 2);
    frame += n;
    return { tile: i, at: Math.round((mid / OUT.fps) * 100) / 100, frame: mid, subject: s.subject ?? null };
  });
  if (!parts.length) return [];
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const pick = parts.map((p) => `eq(n\\,${p.frame})`).join('+');
  const rows = Math.ceil(parts.length / 6);
  const r = await runFfmpeg(['-y', '-i', videoFile, '-an', '-vf', `select='${pick}',scale=180:-2,tile=6x${rows}`, '-frames:v', '1', '-q:v', '4', outFile]);
  if (r.code !== 0) throw new Error(`Could not make the parts sheet for ${videoFile}`);
  return parts.map(({ tile, at, subject }) => ({ tile, at, subject }));
}
