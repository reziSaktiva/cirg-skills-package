import { spawn } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';

// The bundled binary only (ADR 0014); the machine's own ffmpeg is never used.
export const FFMPEG = ffmpegPath;

/** Runs ffmpeg and resolves { code, stderr }. Never throws on a non-zero exit. */
export function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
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
  const d = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  const v = stderr.match(/Video:.*?[\s,](\d{2,5})x(\d{2,5})/);
  if (!d || !v) throw new Error(`Not a readable video: ${file}`);
  let width = Number(v[1]);
  let height = Number(v[2]);
  const rot = stderr.match(/rotation of (-?[\d.]+) degrees/);
  if (rot && Math.abs(Math.round(Number(rot[1]))) % 180 === 90) [width, height] = [height, width];
  const fps = stderr.match(/(\d+(?:\.\d+)?) fps/);
  const made = stderr.match(/creation_time\s*:\s*(\S+)/);
  const recordedAt = made && !Number.isNaN(Date.parse(made[1])) ? new Date(made[1]).toISOString() : null;
  return {
    recordedAt,
    duration: Math.round((Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3])) * 100) / 100,
    width,
    height,
    fps: fps ? Number(fps[1]) : null,
    hasAudio: /Stream #\d+:\d+.*Audio:/.test(stderr),
  };
}
