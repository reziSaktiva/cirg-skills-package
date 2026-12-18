// The cover frame: a frame from the hero shot, for the networks that let Buffer pick one (Instagram, TikTok, Pinterest;
// ADR 0030). Buffer takes it as `thumbnailOffset` in milliseconds on the video asset
// (https://developers.buffer.com/types/VideoMetadataInput.md); no network takes a separate cover image.
//
// There is no "hero" field. Every reel and story opens with the hero (the finished dish in close shots), so the hero shot
// is the first segment of the cut plan the version was made from (`v-N/assets/cut-plan.json`, written by `cirg video apply`).
// The cover is the middle of that segment: its length is on screen from time 0, at real speed, so the middle is half its
// length. A version without the cut plan (made before it was kept) gets no cover frame, and the network picks its own.
import fs from 'node:fs';
import path from 'node:path';
import { readJsonFile } from '../json.mjs';
import { CUT_PLAN_FILE } from '../paths.mjs';

/** The cover frame time in ms for a video output version, or null when its cut plan has no usable first segment. */
export function coverOffset(output) {
  const file = path.join(output.dir, 'assets', CUT_PLAN_FILE);
  if (!fs.existsSync(file)) return null;
  let plan;
  try { plan = readJsonFile(file); } catch { return null; }
  const first = plan?.outputs?.[output.id]?.segments?.[0];
  const length = Number(first?.end) - Number(first?.start);
  return length > 0 ? Math.round((length / 2) * 1000) : null;
}

/** `createPost.assets` for the cover, or {} when there is no cover frame. The agent adds the uploaded file's ID to the entry. */
export function coverAssets(output) {
  const thumbnailOffset = coverOffset(output);
  return thumbnailOffset === null ? {} : { assets: { videos: [{ metadata: { thumbnailOffset } }] } };
}
