// Shared helpers for the `cirg posts` tests (test/posts-*.test.mjs). Not a test itself: node runs it as an empty test file.
// Everything here builds what an editor's work folder holds after the content skills ran, so posting tests never render
// a real reel and never call Buffer. See src/posts/README.md.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { runFfmpeg } from '../src/video/ffmpeg.mjs';

export const RECIPE = 'air-fryer-garlic-bread';

/** A fresh temporary work folder. */
export const workFolder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-posts-'));

/** Text of a file with CRLF turned into LF, so assertions hold on Windows checkouts (git autocrlf). */
export const lf = (text) => String(text).replace(/\r\n/g, '\n');
export const readLf = (...parts) => lf(fs.readFileSync(path.join(...parts), 'utf8'));
export const readJson = (...parts) => JSON.parse(fs.readFileSync(path.join(...parts), 'utf8'));
const writeJson = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
  return file;
};

/** Runs a command and collects what it prints: { code, printed, json } (json is null when the output is not JSON). */
export async function capture(fn) {
  const log = console.log; const err = console.error;
  let printed = '';
  console.log = (s) => { printed += s + '\n'; };
  console.error = () => {};
  try {
    const code = await fn();
    let json = null;
    try { json = JSON.parse(printed); } catch { /* not JSON */ }
    return { code, printed, json };
  } finally { console.log = log; console.error = err; }
}

/**
 * A finished plan seen as one target's: only its posts and refusals, and the exit code those give. Returns a new result and leaves
 * `r` as it was. (`--outputs` cannot do this: the reel alone has four targets, and the file's captions are for one of them.)
 */
export function onlyTarget(r, target) {
  if (r.json?.step !== 'post') return r;
  const refused = r.json.refused.filter((x) => x.target === target);
  return { ...r, code: refused.length ? 1 : 0, json: { ...r.json, posts: r.json.posts.filter((p) => p.target === target), refused } };
}

/** A small generated clip (a few seconds, tiny frame). noise: random pixels that do not compress, to make a file "big". */
export async function writeClip(file, { w = 160, h = 284, secs = 2, rate = 10, noise = false, audio = true } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const args = ['-y', '-f', 'lavfi', '-i', noise ? `nullsrc=size=${w}x${h}:rate=${rate}:duration=${secs},geq=random(1)*255:128:128` : `testsrc=size=${w}x${h}:rate=${rate}:duration=${secs}`];
  if (audio) args.push('-f', 'lavfi', '-i', `sine=frequency=440:duration=${secs}`);
  args.push('-pix_fmt', 'yuv420p', '-c:v', 'libx264', ...(audio ? ['-c:a', 'aac'] : []), file);
  const r = await runFfmpeg(args);
  assert.equal(r.code, 0, r.stderr);
  return file;
}

/** A small generated jpeg. */
export async function writeImage(file, { w = 100, h = 150 } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp({ create: { width: w, height: h, channels: 3, background: '#cc8844' } }).jpeg().toFile(file);
  return file;
}

/** output/<recipe>/videos/<name>/v-<v>/<name>.mp4, relative to the work folder (ADR 0023). */
export const videoRel = (name, v = 1, recipe = RECIPE) => path.join('output', recipe, 'videos', name, `v-${v}`, `${name}.mp4`);
/** output/<recipe>/images/<role>/v-<v>/<role>.jpg */
export const imageRel = (role, v = 1, recipe = RECIPE) => path.join('output', recipe, 'images', role, `v-${v}`, `${role}.jpg`);

/** Makes version <v> of a finished video (reel, story, full) and returns its absolute path. */
export const writeVideoVersion = (d, name, v = 1, opts, recipe = RECIPE) => writeClip(path.join(d, videoRel(name, v, recipe)), opts);
/** Makes version <v> of a finished image (pinterest, instagram-post) and returns its absolute path. */
export const writeImageVersion = (d, role, v = 1, opts, recipe = RECIPE) => writeImage(path.join(d, imageRel(role, v, recipe)), opts);

/** A work folder with one reel (version 1) for RECIPE. */
export async function reelFolder(opts) {
  const d = workFolder();
  await writeVideoVersion(d, 'reel', 1, opts);
  return d;
}

/** A Buffer channel as `list_channels` could return it (the found file keeps only what cirg reads; extra keys are fine). */
export const channel = (service, id = `${service}-1`, extra = {}) => ({ id, service, name: `Cook It Real Good ${service}`, ...extra });

/** The found file the agent saves after reading Buffer: account, channels and boards. */
export const foundOf = (services = ['instagram', 'facebook', 'tiktok', 'youtube', 'pinterest'], extra = {}) => ({
  account: { timezone: 'America/New_York', organizationId: 'org-1' },
  channels: services.map((s) => channel(s)),
  ...extra,
});

export const FOUND_REL = path.join('projects', RECIPE, 'posts', 'buffer-found.json');
export const CAPTIONS_REL = path.join('projects', RECIPE, 'posts', 'captions.json');

export const writeFound = (d, found = foundOf(), rel = FOUND_REL) => { writeJson(path.join(d, rel), found); return rel.split(path.sep).join('/'); };
export const writeCaptions = (d, captions = { 'instagram-reel': { text: 'Crispy garlic bread in 8 minutes. Save this for dinner tonight!' } }, rel = CAPTIONS_REL) => { writeJson(path.join(d, rel), captions); return rel.split(path.sep).join('/'); };
