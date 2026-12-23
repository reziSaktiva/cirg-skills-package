// What the full video tests (test/full-*.test.mjs, test/own-music.test.mjs) share. It lives here, not in test/, because the
// test runner runs every file under test/ as a test file.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runFfmpeg } from '../src/video/ffmpeg.mjs';
import video from '../src/commands/video.mjs';

export const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-full-'));
export const planPath = (cwd) => path.join(cwd, 'projects', 'pasta', 'videos', 'cut-plan.json');
export const versionDir = (cwd) => path.join(cwd, 'output', 'pasta', 'videos', 'full', 'v-1');
export const fullFile = (cwd) => path.join(versionDir(cwd), 'pasta-full.mp4');
export const silentFile = (cwd) => path.join(versionDir(cwd), 'pasta-full-wo-sounds.mp4');

export const seg = (start, end, file = 's1.mp4', angle = 'side') => ({ angle, file, subject: 'food', start, end });
/** 13s more, the room for the closing scene (test/full-closing.test.mjs): no caption may be on screen in the last 12s. */
export const TAIL = [seg(0, 4), seg(0, 4), seg(0, 4), seg(0, 1)];

export async function quiet(fn) {
  const log = console.log;
  let out = '';
  console.log = (s) => { out += s; };
  try { return { code: await fn(), out }; } finally { console.log = log; }
}

export async function ffmpeg(args) {
  const r = await runFfmpeg(args);
  assert.equal(r.code, 0, r.stderr);
  return r;
}

/** Writes the plan and applies it (the full video only, unless `flags` says otherwise): { code, res }. */
export const apply = async (cwd, plan, flags = { only: 'full' }) => {
  fs.writeFileSync(planPath(cwd), JSON.stringify(plan));
  const r = await quiet(() => video({ args: ['apply', planPath(cwd)], flags, cwd }));
  return { code: r.code, res: JSON.parse(r.out)[0] };
};
