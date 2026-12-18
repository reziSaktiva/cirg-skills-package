import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findCompleteVideo } from '../src/paths.mjs';
import { latestVideo } from '../src/commands/video.mjs';
import { findOutput } from '../src/posts/outputs.mjs';

const put = (cwd, rel) => {
  const f = path.join(cwd, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, 'x');
  return f;
};

test('the complete video is found by its recipe name, then by the old <type>.mp4 name, the same for every caller', () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-cv-'));
  const named = put(cwd, 'output/toast/videos/reel/v-1/toast-reel.mp4');
  const old = put(cwd, 'output/toast/videos/story/v-1/story.mp4');
  put(cwd, 'output/toast/videos/story/v-1/toast-story-wo-sounds.mp4'); // never taken for the complete video
  const full = put(cwd, 'output/toast/videos/full/v-1/full.mp4');
  const dir = (type) => path.join(cwd, 'output/toast/videos', type, 'v-1');
  assert.equal(findCompleteVideo(dir('reel'), 'toast', 'reel'), named);
  assert.equal(findCompleteVideo(dir('story'), 'toast', 'story'), old);
  assert.equal(findCompleteVideo(dir('full'), 'toast', 'full'), full);
  assert.equal(findCompleteVideo(null, 'toast', 'reel'), null);
  assert.equal(findCompleteVideo(dir('reel'), 'toast', 'story'), null);
  assert.equal(latestVideo(cwd, 'toast', 'story'), old, 'frames --rendered sees an old version');
  assert.equal(findOutput(cwd, 'toast', 'story').file, old, 'posting sees it too');
  assert.equal(findOutput(cwd, 'toast', 'reel').name, 'toast-reel.mp4');
});
