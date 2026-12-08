import fs from 'node:fs';
import { spawn } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';

// The bundled binary only (ADR 0014); the machine's own ffmpeg is never used.
export const FFMPEG = ffmpegPath;

/** Runs ffmpeg and resolves { code, stderr }. Never throws on a non-zero exit. */
export function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    if (!FFMPEG || !fs.existsSync(FFMPEG)) {
      reject(new Error('The video tool (ffmpeg) is missing from this install. Reinstall the cirg package without blocking its downloads, or ask for help.'));
      return;
    }
    const p = spawn(FFMPEG, ['-hide_banner', '-nostdin', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    p.stderr.on('data', (d) => { stderr += d; });
    p.on('error', reject);
    p.on('close', (code) => resolve({ code, stderr }));
  });
}

/** Reads duration, upright size and audio from `ffmpeg -i` (no ffprobe is bundled). */
export async function probe(file) {
  const { stderr } = await runFfmpeg(['-i', file]);
  let d = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!d && /Duration:\s*N\/A/.test(stderr)) {
    // No duration in the header (some screen or live recordings): read the file through once and take the last time reported.
    const pass = await runFfmpeg(['-i', file, '-map', '0:v:0', '-f', 'null', '-']);
    d = [...pass.stderr.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)].pop();
  }
  const v = stderr.match(/Video:.*?[\s,](\d{2,5})x(\d{2,5})/);
  if (!d || !v) throw new Error(`Not a readable video: ${file}`);
  let width = Number(v[1]);
  let height = Number(v[2]);
  const rot = stderr.match(/rotation of (-?[\d.]+) degrees/);
  if (rot && Math.abs(Math.round(Number(rot[1]))) % 180 === 90) [width, height] = [height, width];
  const fps = stderr.match(/(\d+(?:\.\d+)?) fps/);
  const made = stderr.match(/creation_time\s*:\s*(\S+)/);
  // Editing apps often write a placeholder (1970, 1904) here: a time before 2000 is treated as missing.
  const when = made ? Date.parse(made[1]) : NaN;
  const recordedAt = Number.isFinite(when) && when >= Date.parse('2000-01-01') ? new Date(when).toISOString() : null;
  return {
    recordedAt,
    duration: Math.round((Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3])) * 100) / 100,
    width,
    height,
    fps: fps ? Number(fps[1]) : null,
    hasAudio: /Stream #\d+:\d+.*Audio:/.test(stderr),
  };
}
