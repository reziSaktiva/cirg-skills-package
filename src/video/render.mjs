import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { probe, runFfmpeg } from './ffmpeg.mjs';
import { OUT, OUTPUTS } from './plan.mjs';

const even = (n) => Math.max(2, Math.floor(n / 2) * 2);

/** The picture area to keep: the given crop, or the largest centred 9:16 area. */
export function resolveCrop(crop, width, height) {
  if (crop) return { left: Math.round(crop.left), top: Math.round(crop.top), width: even(crop.width), height: even(crop.height) };
  const target = OUT.width / OUT.height;
  const w = width / height > target ? even(height * target) : even(width);
  const h = width / height > target ? even(height) : even(width / target);
  return { left: Math.floor((width - w) / 2), top: Math.floor((height - h) / 2), width: w, height: h };
}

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
  // Whole frames only, rounded down, so a part is never longer than planned and the joined video stays under its cap.
  const frames = Math.max(1, Math.floor(((seg.end - seg.start) / speed) * OUT.fps + 1e-6));
  return ['-y', '-ss', String(seg.start), '-t', String(seg.end - seg.start), '-i', srcFile, '-an', '-vf', vf, '-frames:v', String(frames),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', String(OUT.fps), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile];
}

/** Renders one output (reel or story) from its segments. Returns the written file. */
export async function renderOutput(plan, name, sourceRoot, outFile) {
  const segs = plan.outputs[name].segments;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-video-'));
  try {
    const parts = [];
    for (const [i, s] of segs.entries()) {
      const clip = plan.clips.find((c) => c.angle === s.angle && c.file === s.file);
      const part = path.join(tmp, `part-${String(i).padStart(3, '0')}.mp4`);
      const r = await runFfmpeg(segmentArgs(s, clip, path.join(sourceRoot, s.angle, s.file), part));
      if (r.code !== 0) throw new Error(`ffmpeg failed on ${name} segment ${i + 1} (${s.angle}/${s.file}): ${r.stderr.trim().split('\n').slice(-2).join(' ')}`);
      parts.push(part);
    }
    const list = path.join(tmp, 'list.txt');
    fs.writeFileSync(list, parts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'));
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    const r = await runFfmpeg(['-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', outFile]);
    if (r.code !== 0) throw new Error(`ffmpeg failed joining ${name}: ${r.stderr.trim().split('\n').slice(-2).join(' ')}`);
    const made = await probe(outFile);
    if (made.duration > OUTPUTS[name].maxSeconds + 0.02) {
      fs.rmSync(outFile, { force: true });
      throw new Error(`${name} came out ${made.duration}s, over the ${OUTPUTS[name].maxSeconds}s limit. Shorten some segments in the plan.`);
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
