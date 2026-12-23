import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ownVersion } from '../release.mjs';
import { loudness, probe, runFfmpeg } from './ffmpeg.mjs';
import { CLIP_SOUND_LUFS, DEFAULT_MUSIC_LUFS, VOICE_LUFS, VOICEOVER_MUSIC_LUFS, musicPath, SFX_DIR, OUTPUTS, SWIPE_SECONDS, keepsSound, rateOf, needsSideBars, screenScale, segmentFrames, joinedSeconds } from './plan.mjs';
import { renderCaption, renderClock } from './captions.mjs';
import { renderLogo } from './logo.mjs';
import { renderTitle } from './title.mjs';
import { closingAt, closingFiles, closingFilters, darkeningFilters, wholeBeforeEnd } from './closing.mjs';
import { RECIPE_STYLE, TITLE_STYLE } from './wrap.mjs';
import { STEADY, detectMotion, needsSteadying, shakeOf, steadiestStart, steadySettings, transformFilter } from './steady.mjs';

// The team's end card: the website starts this much larger and eases down to its size, as in their reel.
export const ZOOM_OUT = { from: 1.3, seconds: 1 };

const even = (n) => Math.max(2, Math.floor(n / 2) * 2);

/** The picture area to keep: the given crop, or the largest centred area with the shape of `frame` (an output; default the reel's, 9:16). */
export function resolveCrop(crop, width, height, frame = OUTPUTS.reel) {
  if (crop) return { left: Math.round(crop.left), top: Math.round(crop.top), width: even(crop.width), height: even(crop.height) };
  if (frame.width > frame.height && height > width) return { left: 0, top: 0, width: even(width), height: even(height) }; // vertical clip in a landscape video: kept whole (see sideBars)
  const target = frame.width / frame.height;
  const w = width / height > target ? even(height * target) : even(width);
  const h = width / height > target ? even(height) : even(width / target);
  return { left: Math.floor((width - w) / 2), top: Math.floor((height - h) / 2), width: w, height: h };
}

/**
 * A vertical picture in a landscape video (full) is shown whole, centred over a blurred, enlarged copy of itself,
 * instead of a thin cropped strip. `area` is the part of the clip being shown (resolveCrop); a crop narrower than 16:9 is fitted whole the same way.
 */
export { needsSideBars };
export function sideBarsFilter(frame) {
  const bw = Math.round(frame.width / 4), bh = Math.round(frame.height / 4);
  return [`split=2[sb_a][sb_b]`,
    `[sb_a]scale=${bw}:${bh}:force_original_aspect_ratio=increase,crop=${bw}:${bh},boxblur=10:3,scale=${frame.width}:${frame.height}[sb_bg]`,
    `[sb_b]scale=${frame.width}:${frame.height}:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos[sb_fg]`,
    `[sb_bg][sb_fg]overlay=(W-w)/2:(H-h)/2`].join(';');
}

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

/**
 * The crop of one part. With `pan` ({ left, top }: where the crop ends), the crop slides there in a straight line over
 * the part, like the team's slow move across the plate at the end of the reel.
 */
export function cropFilter(seg, clip, frame = OUTPUTS.reel) {
  const c = resolveCrop(seg.crop, clip.width, clip.height, frame);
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
export function swipeFilter(seconds, { swipeIn = false, swipeOut = false } = {}, frame = OUTPUTS.reel) {
  if (!swipeIn && !swipeOut) return [];
  const W = frame.width;
  const D = SWIPE_SECONDS;
  const leave = Math.round((seconds - D) * 1000) / 1000;
  const out = Math.round((D - 1 / frame.fps) * 1000) / 1000; // the last frame is at seconds - 1/fps: it must be fully slid
  const x = [`${W}`];
  if (swipeIn) x.push(`-if(lt(t\,${D})\,${W}*pow(1-t/${D}\,2)\,0)`);
  if (swipeOut) x.push(`+if(gt(t\,${leave})\,${W}*pow(min(1\,(t-${leave})/${out})\,2)\,0)`);
  const when = [...(swipeIn ? [`lt(t\,${D})`] : []), ...(swipeOut ? [`gt(t\,${leave})`] : [])].join('+');
  return [`split=3[sw_a][sw_b][sw_c];[sw_b]hflip[sw_l];[sw_c]hflip[sw_r];[sw_l][sw_a][sw_r]hstack=inputs=3`,
    `crop=${W}:${frame.height}:'${x.join('')}':0`, `avgblur=sizeX=${SWIPE.blur}:sizeY=1:enable='${when}'`];
}

/**
 * The ffmpeg arguments that cut, steady, grade and scale one part. `look`: { gamma, trf, stab } from measurePart()
 * (the stabiliser's motion file) and steadySettings(); without trf and stab the part is only graded. `swipeOut`: the
 * next part swipes in, so this one slides out at its end.
 */
export function segmentArgs(seg, clip, srcFile, outFile, look = {}, { swipeOut = false } = {}, frame = OUTPUTS.reel) {
  const frames = segmentFrames(seg, frame);
  const vf = [
    cropFilter(seg, clip, frame),
    ...(look.trf && look.stab ? [transformFilter(look.trf, look.stab)] : []),
    ...(needsSideBars(resolveCrop(seg.crop, clip.width, clip.height, frame), clip, frame) ? [sideBarsFilter(frame)] : [`scale=${frame.width}:${frame.height}:flags=lanczos`]),
    `setsar=1`,
    `eq=contrast=${GRADE.contrast}:saturation=${GRADE.saturation}:gamma=${look.gamma ?? 1}`,
    `cas=strength=${GRADE.sharpen}`,
    `fps=${rateOf(frame)}`,
    'setpts=PTS-STARTPTS',
    ...swipeFilter(frames / frame.fps, { swipeIn: seg.transition === 'swipe', swipeOut }, frame),
    'format=yuv420p',
  ].join(',');
  return ['-y', '-ss', String(seg.start), '-t', String(seg.end - seg.start), '-i', srcFile, '-an', '-vf', vf, '-frames:v', String(frames),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', rateOf(frame), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile];
}

/**
 * Reads one part once: its average brightness (for the gamma) and its camera motion (the stabiliser's first pass,
 * kept in `trf` for the second): { gamma, trf, steps }. Without a motion file the part is only graded.
 */
export async function measurePart(seg, clip, srcFile, trf, frame = OUTPUTS.reel) {
  const c = resolveCrop(seg.crop, clip.width, clip.height, frame);
  const bright = ',scale=160:-2,signalstats,metadata=print:key=lavfi.signalstats.YAVG';
  const { steps, stderr } = await detectMotion(srcFile, c, seg.start, seg.end - seg.start, trf, bright);
  let ys = [...stderr.matchAll(/YAVG=(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
  if (!ys.length) {
    // The stabiliser's pass failed: the part is not steadied, but it is still graded from a brightness-only pass.
    const r = await runFfmpeg(['-ss', String(seg.start), '-t', String(seg.end - seg.start), '-i', srcFile, '-an', '-vf', `crop=${c.width}:${c.height}:${c.left}:${c.top}${bright}`, '-f', 'null', '-']);
    ys = [...r.stderr.matchAll(/YAVG=(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
    return { gamma: ys.length ? gammaFor(ys.reduce((a, b) => a + b, 0) / ys.length) : 1, steps: [] };
  }
  return { gamma: gammaFor(ys.reduce((a, b) => a + b, 0) / ys.length), trf: steps.length ? trf : undefined, steps };
}

/** How much a cut part still shakes, in pixels of the video. */
async function partShake(file, seconds, trf, frame) {
  const { steps } = await detectMotion(file, { left: 0, top: 0, width: frame.width, height: frame.height }, 0, seconds, trf);
  return shakeOf(steps, frame.fps).shake;
}

/**
 * Cuts one part to `part`, steadying it first when its raw clip needs it (see steady.mjs). May move `seg` (start and
 * end, same length) to a steadier stretch of the clip, unless `keepPlace` (a rim label is drawn on it, placed for the
 * planned picture). Returns the steadying report, or null for a part left as filmed. `label` names the part in errors.
 */
async function cutPart(seg, clip, src, part, { swipeIn, swipeOut, keepPlace = false }, tmp, label, frame) {
  const id = label.replace(/\W+/g, '-');
  const cut = async (look, file = part, s = seg, out = swipeOut) => {
    const r = await runFfmpeg(segmentArgs(s, clip, src, file, look, { swipeOut: out }, frame));
    if (r.code !== 0) throw new Error(`ffmpeg failed on ${label} (${seg.angle}/${seg.file}): ${tail(r)}`);
  };
  const seconds = segmentFrames(seg, frame) / frame.fps;
  // A swipe moves the whole picture, so a part that swipes is measured from a copy cut without it.
  const settle = async (look) => {
    await cut(look);
    if (!swipeIn && !swipeOut) return partShake(part, seconds, path.join(tmp, `check-${id}.trf`), frame);
    const plain = path.join(tmp, `check-${id}.mp4`);
    await cut(look, plain, { ...seg, transition: undefined }, false);
    return partShake(plain, seconds, path.join(tmp, `check-${id}.trf`), frame);
  };
  const look = await measurePart(seg, clip, src, path.join(tmp, `part-${id}.trf`), frame);
  const need = await needsSteadying(seg, clip, src, tmp, frame);
  if (!need.steady || !look.trf) { await cut({ gamma: look.gamma }); return null; }
  const crop = resolveCrop(seg.crop, clip.width, clip.height, frame);
  const fps = look.steps.length / (seg.end - seg.start);
  let stab = steadySettings(0, look.steps, fps, crop);
  const report = { why: need.why, before: shakeOf(look.steps, fps, { scale: screenScale(crop, clip, frame) }).shake, after: await settle({ gamma: look.gamma, trf: look.trf, stab }), zoom: stab.zoom, tries: 1 };
  if (report.after > STEADY.maxShake) {
    // Second try: the steadiest stretch close by (same take, same length), steadied harder.
    const frames = segmentFrames(seg, frame);
    const best = keepPlace ? null : await steadiestStart(seg, clip, crop, src, path.join(tmp, `search-${id}.trf`), frame);
    let again = look;
    if (best && Math.abs(best.start - seg.start) >= 0.05) {
      const length = seg.end - seg.start;
      report.moved = { from: [seg.start, seg.end] };
      seg.start = best.start;
      seg.end = Math.round((best.start + length) * 1000) / 1000;
      while (segmentFrames(seg, frame) < frames) seg.end = Math.round((seg.end + 0.001) * 1000) / 1000;
      report.moved.to = [seg.start, seg.end];
      again = await measurePart(seg, clip, src, path.join(tmp, `part-${id}-2.trf`), frame);
    }
    if (again.trf) {
      stab = steadySettings(1, again.steps, again.steps.length / (seg.end - seg.start), crop);
      Object.assign(report, { after: await settle({ gamma: again.gamma, trf: again.trf, stab }), zoom: stab.zoom, tries: 2 });
    }
  }
  report.steady = report.after <= STEADY.maxShake;
  return report;
}

const tail = (r) => r.stderr.trim().split('\n').slice(-2).join(' ');

// How the music makes room for a voice-over: it is compressed by the voice itself (a sidechain), so it dips by about
// 8 to 10 dB within 20ms of the voice starting and comes back up over 400ms in the pauses. The threshold (a share of
// full scale) sits well under the levelled voice, so every word counts.
export const DUCK = { threshold: 0.02, ratio: 8, attack: 20, release: 400, knee: 4 };

/**
 * The filter that brings a track to a loud target (the full video): a plain gain and a limiter, because one-pass loudnorm
 * will not push peaks past its limit and so falls short. The limiter takes some loudness back, so the gain is measured
 * through it and corrected.
 */
async function loudLevel(file, seconds, target, peak) {
  const filter = (gain) => `volume=${gain.toFixed(2)}dB,alimiter=limit=${(10 ** (peak / 20)).toFixed(3)}:level=false`;
  const start = await loudness(file, seconds);
  if (start == null) return filter(0);
  let gain = target - start;
  for (let pass = 0; pass < 3; pass++) {
    const short = target - (await loudness(file, seconds, filter(gain)) ?? target);
    if (Math.abs(short) < 0.3) break;
    gain += short;
  }
  return filter(gain);
}

/**
 * The sound track for one output as an AAC file: each segment's own sound (silence where it is muted), joined,
 * with the chosen music under it, the voice-over and any sound effects on top. A voice-over is levelled to
 * VOICE_LUFS, and the music and clip sound under it dip whenever it speaks (DUCK), so the voice stays clear.
 * Returns null when there is none.
 */
export async function buildAudio(plan, name, sourceRoot, tmp, seconds, workDir = null) {
  const frame = OUTPUTS[name];
  // The full video has no voice-over or sound effects, whatever the plan says. With music the clips' own sound is muted (the
  // music replaces it, ADR 0031); with `music: false` it is the whole track.
  const o = frame.noVoiceover ? { ...plan.outputs[name], voiceover: null, sfx: [] } : plan.outputs[name];
  const segs = o.segments;
  const wantClips = frame.clipSound && !(frame.musicReplacesClips && o.music);
  const SR = frame.sampleRate;
  const inputs = [];
  const chains = [];
  const labels = [];
  let heard = 0;
  segs.forEach((s, i) => {
    const clip = plan.clips.find((c) => c.angle === s.angle && c.file === s.file);
    const dur = segmentFrames(s, frame) / frame.fps;
    if (wantClips && clip.hasAudio && keepsSound(s, o)) {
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
  const bed = []; // the layers that make room for the voice-over
  const nextInput = () => inputs.filter((a) => a === '-i').length;
  const fit = `aresample=${SR},aformat=channel_layouts=stereo`;
  const pad = `apad=whole_dur=${seconds},atrim=0:${seconds},asetpts=PTS-STARTPTS`; // every layer runs the whole video
  if (heard) {
    // Without music (the editor asked) the clip sound is the whole track: evened out and kept low.
    const even = o.music === false ? `,dynaudnorm=f=250:g=15,loudnorm=I=${CLIP_SOUND_LUFS}:TP=-3:LRA=7` : '';
    parts.push(`${labels.join('')}concat=n=${segs.length}:v=0:a=1${even},${pad}[clips]`);
    bed.push('[clips]');
  }
  if (o.music) {
    const mIdx = nextInput();
    // A short track loops under a reel or story; under the full video a track is never looped (the plan check refuses a short one).
    inputs.push(...(frame.neverLoopMusic ? [] : ['-stream_loop', '-1']), '-i', musicPath(workDir, o.music));
    const fade = Math.min(frame.fadeOutSeconds ?? 2, seconds / 4);
    const peak = frame.musicLufs != null ? -1.5 : -3; // a loud master has little room under the true-peak limit
    const target = o.musicLoudness ?? frame.musicLufs ?? (o.voiceover ? VOICEOVER_MUSIC_LUFS : DEFAULT_MUSIC_LUFS);
    const level = frame.musicLufs != null
      ? await loudLevel(musicPath(workDir, o.music), seconds, target, peak)
      : `loudnorm=I=${target}:TP=${peak}:LRA=11`;
    parts.push(`[${mIdx}:a]${fit},atrim=0:${seconds},asetpts=PTS-STARTPTS,${level},${fit},afade=t=in:st=0:d=1,afade=t=out:st=${(seconds - fade).toFixed(3)}:d=${fade.toFixed(3)},${pad}[music]`);
    bed.push('[music]');
  }
  if (o.voiceover) {
    const vIdx = nextInput();
    inputs.push('-i', path.join(sourceRoot, o.voiceover));
    const level = `loudnorm=I=${VOICE_LUFS}:TP=-1.5:LRA=11,${fit}`; // loudnorm resamples; fit puts it back
    if (bed.length) {
      parts.push(`[${vIdx}:a]${fit},${level},${pad},asplit=2[vo][vokey]`);
      const d = DUCK;
      parts.push(`${bed.join('')}${bed.length > 1 ? `amix=inputs=${bed.length}:duration=first:normalize=0` : 'anull'}[bedin]`);
      parts.push(`[bedin][vokey]sidechaincompress=threshold=${d.threshold}:ratio=${d.ratio}:attack=${d.attack}:release=${d.release}:knee=${d.knee}[ducked]`);
      layers.push('[ducked]');
    } else {
      parts.push(`[${vIdx}:a]${fit},${level},${pad}[vo]`);
    }
    layers.push('[vo]');
  } else {
    layers.push(...bed);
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
  const r = await runFfmpeg(['-y', ...inputs, '-filter_complex', parts.join(';'), '-map', last, '-t', String(seconds), '-c:a', 'aac', '-ar', String(SR), '-b:a', '192k', file]);
  if (r.code !== 0) throw new Error(`ffmpeg failed building the ${name} sound: ${tail(r)}`);
  return file;
}

/**
 * Writes one finished file from the joined parts: draws the logo, the title box, the closing scene and the captions, adds the sound track the output `o` asks for,
 * and checks the result against the frame (length and size). `job`: { plan, name, sourceRoot, tmp, seconds, joined, frame }.
 */
async function finishVideo({ plan, name, sourceRoot, tmp, seconds, joined, frame, fonts, workDir }, outFile, o) {
  const audio = await buildAudio({ ...plan, outputs: { ...plan.outputs, [name]: o } }, name, sourceRoot, tmp, seconds, workDir);
  const captions = o.captions ?? [];
  const args = ['-y', '-i', joined];
  const graph = [];
  let v = '0:v';
  let inputs = 1;
  if (frame.closingScene) {
    const dark = darkeningFilters({ v, seconds, rate: rateOf(frame), frame });
    graph.push(...dark.graph);
    v = dark.v;
  }
  const logo = await renderLogo(frame);
  fs.writeFileSync(path.join(tmp, 'logo.png'), logo.png);
  args.push('-i', path.join(tmp, 'logo.png'));
  graph.push(`[${v}][${inputs}:v]overlay=${logo.left}:${logo.top}[logo]`);
  v = 'logo';
  inputs++;
  if (frame.openingScene) {
    // The title box comes in shortly after the start and goes at the first cut, counted in frames so none of it is left over.
    const title = await renderTitle(o.title, frame);
    fs.writeFileSync(path.join(tmp, 'title.png'), title.png);
    args.push('-i', path.join(tmp, 'title.png'));
    graph.push(`[${v}][${inputs}:v]overlay=${title.left}:${title.top}:enable='gte(t,${TITLE_STYLE.start})*lt(n,${segmentFrames(o.segments[0], frame)})'[title]`);
    v = 'title';
    inputs++;
  }
  if (frame.closingScene) {
    const addInput = (input) => { args.push(...input); return inputs++; };
    const closing = closingFilters({ v, seconds, rate: rateOf(frame), addInput });
    graph.push(...closing.graph);
    v = closing.v;
  }
  for (const [i, c] of captions.entries()) {
    if (c.style === 'clock') {
      // An animated icon: one picture per frame, shifted to its start time, shown only while it lasts.
      const clock = await renderClock(c.end - c.start, frame);
      const dir = path.join(tmp, `clock-${i}`);
      fs.mkdirSync(dir, { recursive: true });
      clock.frames.forEach((png, k) => fs.writeFileSync(path.join(dir, `f-${String(k).padStart(4, '0')}.png`), png));
      args.push('-framerate', rateOf(frame), '-start_number', '0', '-i', path.join(dir, 'f-%04d.png'));
      graph.push(`[${inputs}:v]format=rgba,setpts=PTS+${c.start}/TB[k${i}]`);
      graph.push(`[${v}][k${i}]overlay=${clock.left}:${clock.top}:eof_action=pass:enable='between(t,${c.start},${c.end})'[v${i}]`);
      v = `v${i}`;
      inputs++;
      continue;
    }
    const img = await renderCaption(c, fonts, frame);
    const file = path.join(tmp, `caption-${i}.png`);
    fs.writeFileSync(file, img.png);
    const on = `enable='between(t,${c.start},${c.end})'`;
    if (c.effect === 'zoom-out') {
      // Starts ZOOM_OUT.from times its size and eases down to it over ZOOM_OUT.seconds, centred on its place.
      const z = `(1+${ZOOM_OUT.from - 1}*pow(max(0,1-t/${ZOOM_OUT.seconds}),2))`;
      args.push('-loop', '1', '-framerate', rateOf(frame), '-t', String(c.end - c.start), '-i', file);
      graph.push(`[${inputs}:v]format=rgba,scale=w='trunc(iw*${z}/2)*2':h='trunc(ih*${z}/2)*2':eval=frame,setpts=PTS+${c.start}/TB[z${i}]`);
      graph.push(`[${v}][z${i}]overlay=x='${img.left + img.width / 2}-w/2':y='${img.top + img.height / 2}-h/2':eval=frame:${on}[v${i}]`);
    } else if (frame.recipeCaptions) {
      // Fades in from its start and out to its end (shorter fades on a caption too short for both).
      const d = c.end - c.start;
      const [fadeIn, fadeOut] = [Math.min(RECIPE_STYLE.fadeIn, d / 2), Math.min(RECIPE_STYLE.fadeOut, d / 2)];
      args.push('-loop', '1', '-framerate', rateOf(frame), '-t', String(d), '-i', file);
      graph.push(`[${inputs}:v]format=rgba,fade=t=in:st=0:d=${fadeIn}:alpha=1,fade=t=out:st=${(d - fadeOut).toFixed(3)}:d=${fadeOut}:alpha=1,setpts=PTS+${c.start}/TB[c${i}]`);
      graph.push(`[${v}][c${i}]overlay=${img.left}:${img.top}:eof_action=pass:${on}[v${i}]`);
    } else {
      args.push('-i', file);
      graph.push(`[${v}][${inputs}:v]overlay=${img.left}:${img.top}:${on}[v${i}]`);
    }
    v = `v${i}`;
    inputs++;
  }
  if (audio) args.push('-i', audio);
  args.push('-filter_complex', graph.join(';'), '-map', `[${v}]`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', rateOf(frame));
  if (audio) args.push('-map', `${inputs}:a`, '-c:a', 'copy', '-shortest');
  args.push('-t', String(seconds), '-movflags', '+faststart', outFile);
  const f = await runFfmpeg(args);
  if (f.code !== 0) throw new Error(`ffmpeg failed adding the logo, captions or sound to ${name}: ${tail(f)}`);
  await checkFinished(outFile, name, frame);
}

/** A finished file that is too long or the wrong size is removed and refused. */
async function checkFinished(outFile, name, frame) {
  const made = await probe(outFile);
  if (made.duration > OUTPUTS[name].maxSeconds + 0.02) {
    fs.rmSync(outFile, { force: true });
    throw new Error(`${name} came out ${made.duration}s, over the ${OUTPUTS[name].maxSeconds}s limit. Shorten some segments in the plan.`);
  }
  if (made.width !== frame.width || made.height !== frame.height) {
    fs.rmSync(outFile, { force: true });
    throw new Error(`${name} came out ${made.width}x${made.height}, not the planned ${frame.width}x${frame.height}.`);
  }
}

/**
 * Everything the picture of an output is made from: its parts (not their sound), its captions and title, the footage files,
 * the closing scene's pictures and this package's version. Two equal keys give the same picture, so it need not be rendered again.
 */
export function pictureKey(plan, name, sourceRoot) {
  const o = plan.outputs[name];
  const segments = o.segments.map(({ sound, ...s }) => s);
  const footage = [...new Set(segments.map((s) => path.join(s.angle, s.file)))].map((f) => {
    const { size, mtimeMs } = fs.statSync(path.join(sourceRoot, f));
    return [f, size, mtimeMs, plan.clips.find((c) => path.join(c.angle, c.file) === f)];
  });
  const closing = OUTPUTS[name].closingScene ? closingFiles().map((f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex')) : [];
  return createHash('sha256').update(JSON.stringify([ownVersion(), name, segments, o.captions ?? [], o.title ?? null, closing, footage])).digest('hex');
}

/**
 * Writes the complete video from a picture already rendered (the video without sounds): only the sound is made and added,
 * the picture is not encoded again. `segments`: the parts as they were cut (a shaky one may have moved).
 */
export async function addSound(plan, name, sourceRoot, pictureFile, outFile, { segments, workDir = null }) {
  const frame = OUTPUTS[name];
  const o = { ...plan.outputs[name], segments };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-video-'));
  try {
    const seconds = joinedSeconds(segments, frame);
    const audio = await buildAudio({ ...plan, outputs: { ...plan.outputs, [name]: o } }, name, sourceRoot, tmp, seconds, workDir);
    const sound = audio ? ['-i', audio, '-map', '0:v', '-map', '1:a', '-shortest'] : ['-map', '0:v'];
    const r = await runFfmpeg(['-y', '-i', pictureFile, ...sound, '-c', 'copy', '-t', String(seconds), '-movflags', '+faststart', outFile]);
    if (r.code !== 0) throw new Error(`ffmpeg failed adding the sound to ${name}: ${tail(r)}`);
    await checkFinished(outFile, name, frame);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** The same picture with no sound track, without encoding it again. */
async function copyPicture(from, to, name) {
  const r = await runFfmpeg(['-y', '-i', from, '-map', '0:v', '-c', 'copy', '-an', '-movflags', '+faststart', to]);
  if (r.code !== 0) throw new Error(`ffmpeg failed making ${name} without sounds: ${tail(r)}`);
}

/**
 * Renders one output (reel, story or full) from its segments. Returns { file, segments, steadied }: the written file, the
 * segments as cut (a shaky one may have moved to a steadier stretch of its clip, same length), and one report per
 * steadied part ({ segment, file, subject, why, before, after, zoom, tries, moved?, steady }; before and after are
 * the shake in pixels of the video). With `clipsDir`, the cut and scaled parts the video was joined from are kept
 * there (part-001.mp4, ...), for the version's assets. `fonts`: the caption fonts from captionFonts() (default: the
 * bundled font).
 */
export async function renderOutput(plan, name, sourceRoot, outFile, { clipsDir = null, fonts, withoutSoundsFile = null, workDir = null } = {}) {
  const frame = OUTPUTS[name];
  const o0 = plan.outputs[name];
  const segs = o0.segments.map((s) => ({ ...s }));
  const o = { ...o0, segments: segs };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-video-'));
  try {
    const parts = [];
    const steadied = [];
    const rims = (o.captions ?? []).filter((c) => c.rim);
    let at = 0;
    for (const [i, s] of segs.entries()) {
      const clip = plan.clips.find((c) => c.angle === s.angle && c.file === s.file);
      const id = String(i + 1).padStart(3, '0');
      const part = path.join(tmp, `part-${id}.mp4`);
      const src = path.join(sourceRoot, s.angle, s.file);
      const seconds = segmentFrames(s, frame) / frame.fps;
      // A rim label is placed on the bowl as planned: the shot under it is never moved to another stretch.
      const rimOn = rims.some((c) => c.start < at + seconds && c.end > at);
      const how = { swipeIn: s.transition === 'swipe', swipeOut: segs[i + 1]?.transition === 'swipe', keepPlace: rimOn };
      const report = await cutPart(s, clip, src, part, how, tmp, `${name} segment ${i + 1}`, frame);
      if (report) steadied.push({ segment: i + 1, file: `${s.angle}/${s.file}`, subject: s.subject ?? null, ...report, ...(rimOn ? { rimLabels: true } : {}) });
      parts.push(part);
      at += seconds;
    }
    const list = path.join(tmp, 'list.txt');
    fs.writeFileSync(list, parts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'));
    const joined = path.join(tmp, 'joined.mp4');
    const r = await runFfmpeg(['-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', joined]);
    if (r.code !== 0) throw new Error(`ffmpeg failed joining ${name}: ${tail(r)}`);
    const seconds = joinedSeconds(segs, frame);

    // One picture, up to two sound tracks: the complete video, and the video without sounds (no music, no voice-over, no
    // sound effects; clip sound stays as the plan has it).
    const job = { plan, name, sourceRoot, tmp, seconds, joined, frame, fonts, workDir };
    fs.mkdirSync(path.dirname(outFile ?? withoutSoundsFile), { recursive: true });
    if (outFile) await finishVideo(job, outFile, o);
    if (withoutSoundsFile) {
      // The full video's is completely silent (ADR 0036): the complete video's picture is reused when it was just made.
      if (!frame.silentWithoutSounds) await finishVideo(job, withoutSoundsFile, { ...o, music: o.music === false ? false : null, voiceover: null, sfx: [] });
      else if (outFile) await copyPicture(outFile, withoutSoundsFile, name);
      else await finishVideo(job, withoutSoundsFile, { ...o, segments: segs.map((s) => ({ ...s, sound: false })), music: null });
    }
    if (clipsDir) {
      fs.mkdirSync(clipsDir, { recursive: true });
      parts.forEach((p, i) => fs.copyFileSync(p, path.join(clipsDir, `part-${String(i + 1).padStart(3, '0')}.mp4`)));
    }
    return { file: outFile, withoutSoundsFile, segments: segs, steadied };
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

/** Whether caption `c` is fully shown at `t` seconds: after its fade in and before its fade out. */
const fullyShown = (c, t) => t >= c.start + RECIPE_STYLE.fadeIn && t <= c.end - RECIPE_STYLE.fadeOut;

/**
 * One picture from the middle of each segment of a finished video, 6 per row, so every part can be checked against its
 * subject (the normal sheet's picture every 2s skips the short ones). On the full video (`captions`: its captions) a
 * caption that none of these pictures shows gets a picture of its own, from its middle, and each picture names the
 * captions on it; its tiles are wider, 4 per row, so the words can be read. With a `title`, the first segment's picture shows
 * the title box (its middle is always inside the box's time) and names it, and each part of the closing scene gets a picture,
 * from its middle (the website's near the end, when the picture has darkened), named by `closing`. Returns { parts (in tile order), perRow }.
 */
export async function partsSheet(videoFile, segments, outFile, frame = OUTPUTS.reel, captions = [], title = null) {
  let first = 0;
  const shots = segments.map((s, i) => {
    const n = segmentFrames(s, frame);
    const shot = { from: first, mid: first + Math.floor(n / 2), to: first + n, subject: s.subject ?? null, segment: i };
    first += n;
    return shot;
  });
  const captionsToRead = frame.recipeCaptions ? captions : []; // must be readable on the sheet
  const [perRow, width] = frame.recipeCaptions ? [4, 480] : [6, 180];
  const picks = shots.map((s) => ({ frame: s.mid, subject: s.subject }));
  for (const c of captionsToRead) {
    if (picks.some((p) => fullyShown(c, p.frame / frame.fps))) continue;
    const at = Math.min(first - 1, Math.round(((c.start + c.end) / 2) * frame.fps));
    picks.push({ frame: at, subject: shots.find((s) => at >= s.from && at < s.to)?.subject ?? null });
  }
  // A version with a title was made with the scenes; one with none was made before them and has no closing scene to show.
  const madeWithScenes = Boolean(title);
  const showsClosing = frame.closingScene && madeWithScenes;
  if (showsClosing) {
    for (const before of wholeBeforeEnd()) {
      const at = Math.max(0, Math.min(first - 1, Math.round(first - before * frame.fps)));
      picks.push({ frame: at, subject: shots.find((s) => at >= s.from && at < s.to)?.subject ?? null });
    }
  }
  // One tile per frame (two captions may share one), in the order of the video.
  const parts = [...new Map(picks.map((p) => [p.frame, p])).values()].sort((a, b) => a.frame - b.frame);
  if (!parts.length) return { parts: [], perRow };
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const pick = parts.map((p) => `eq(n\\,${p.frame})`).join('+');
  const rows = Math.ceil(parts.length / perRow);
  const r = await runFfmpeg(['-y', '-i', videoFile, '-an', '-vf', `select='${pick}',scale=${width}:-2,tile=${perRow}x${rows}`, '-frames:v', '1', '-q:v', '4', outFile]);
  if (r.code !== 0) throw new Error(`Could not make the parts sheet for ${videoFile}`);
  return {
    perRow,
    parts: parts.map((p, tile) => {
      const t = p.frame / frame.fps;
      const shown = captionsToRead.filter((c) => t >= c.start && t <= c.end).map((c) => c.text);
      const titled = frame.openingScene && title && t >= TITLE_STYLE.start && p.frame < shots[0].to;
      const closing = showsClosing ? closingAt(t, first / frame.fps)[0] : null;
      return { tile, at: Math.round(t * 100) / 100, subject: p.subject, ...(titled ? { title } : {}), ...(closing ? { closing } : {}), ...(shown.length ? { captions: shown } : {}) };
    }),
  };
}
