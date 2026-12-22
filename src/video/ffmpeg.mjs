import fs from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';

// Homebrew's plain ffmpeg is a slim build with neither vidstab nor libass, so Macs install ffmpeg-full (ADR 0028).
// It is keg-only: it sits in opt/ffmpeg-full beside any plain ffmpeg and replaces nothing.
export const BREW_FFMPEG_INSTALL = 'brew install ffmpeg-full';
// Where Homebrew puts them, first match wins: ffmpeg-full (Apple silicon, Intel), then the plain ffmpeg (Apple silicon, Intel).
export const BREW_FFMPEG = ['/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg', '/usr/local/opt/ffmpeg-full/bin/ffmpeg', '/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'];

// The bundled binary (ADR 0014), except on macOS: the bundled Mac build has no stabiliser (vidstab) and no subtitles
// (libass), so Homebrew's ffmpeg-full is used there when it is installed (ADR 0028). Never any other ffmpeg on the machine.
export function pickFfmpeg({ platform = process.platform, exists = fs.existsSync, bundled = ffmpegPath } = {}) {
  if (platform === 'darwin') {
    const brew = BREW_FFMPEG.find((f) => exists(f));
    if (brew) return brew;
  }
  return bundled;
}
export const FFMPEG = pickFfmpeg();

// What the video skill needs from ffmpeg beyond the basics: steadying shaky shots and burning in the story's subtitles.
export const NEEDED_FILTERS = { steady: ['vidstabdetect', 'vidstabtransform'], subtitles: ['subtitles'] };

/** Which of NEEDED_FILTERS this ffmpeg lacks, as a list of filter names (empty: all there). null when it cannot run. */
export function missingFilters(bin = FFMPEG, run = spawnSync) {
  if (!bin || !fs.existsSync(bin)) return null;
  const r = run(bin, ['-hide_banner', '-filters'], { encoding: 'utf8' });
  if (r.status !== 0 || !r.stdout) return null;
  const has = (f) => new RegExp(`^\\s*\\S+\\s+${f}\\s`, 'm').test(r.stdout);
  return Object.values(NEEDED_FILTERS).flat().filter((f) => !has(f));
}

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

const audioLengths = new Map();
/**
 * The length in seconds of an audio file (a music track), read synchronously because the plan check is. Remembered per file and
 * modification time, so listing every bundled track measures each one once. null when the file cannot be read.
 */
export function audioSeconds(file) {
  if (!FFMPEG || !fs.existsSync(file)) return null;
  const key = `${file}|${fs.statSync(file).mtimeMs}`;
  if (!audioLengths.has(key)) {
    const r = spawnSync(FFMPEG, ['-hide_banner', '-nostdin', '-i', file], { encoding: 'utf8' });
    const d = String(r.stderr ?? '').match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
    audioLengths.set(key, d ? Math.round((Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3])) * 100) / 100 : null);
  }
  return audioLengths.get(key);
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
    sampleRate: Number(stderr.match(/Audio:.*?(\d+) Hz/)?.[1]) || null,
    hasAudio: /Stream #\d+:\d+.*Audio:/.test(stderr),
  };
}

/** The integrated loudness (LUFS) of the first `seconds` of a file's sound, or null when it cannot be measured (silence), optionally after a filter. */
export async function loudness(file, seconds, filter = null) {
  const r = await runFfmpeg(['-t', String(seconds), '-i', file, '-vn', '-af', filter ? `${filter},ebur128` : 'ebur128', '-f', 'null', '-']);
  const found = [...r.stderr.matchAll(/\bI:\s+(-?[\d.]+) LUFS/g)].pop();
  return found && Number(found[1]) > -70 ? Number(found[1]) : null;
}
