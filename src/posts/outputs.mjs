// The finished outputs that can be posted, and where their newest version lives (ADR 0023). All five are defined here so a
// new target adds a file and never an output.
//   reel, story, full  -> output/<recipe>/videos/<id>/v-N/<recipe>-<id>.mp4 (the complete video; full is full.mp4, older reels <id>.mp4)
//                         The <recipe>-<id>-wo-sounds.mp4 beside it is never posted.
//   pinterest, instagram-post -> output/<recipe>/images/<id>/v-N/<id>.jpg
// "story" here is the video; the 1080x1920 story image role is never posted.
import fs from 'node:fs';
import path from 'node:path';
import { outputPath, latestVersion, versions, unix, videoFile } from '../paths.mjs';

export const OUTPUTS = {
  reel: { kind: 'video', folder: 'videos', ext: 'mp4', label: 'reel' },
  story: { kind: 'video', folder: 'videos', ext: 'mp4', label: 'story' },
  full: { kind: 'video', folder: 'videos', ext: 'mp4', label: 'full video' },
  pinterest: { kind: 'image', folder: 'images', ext: 'jpg', label: 'Pinterest pin' },
  'instagram-post': { kind: 'image', folder: 'images', ext: 'jpg', label: 'Instagram post' },
};

/**
 * The version of an output to post: the one asked for (a number) or the newest. Null when the recipe has none.
 * Throws a plain sentence when the asked-for version does not exist.
 * Returns { id, kind, label, version: 'v-N', number, dir, file, rel (file, relative to the work folder, / separators), name (file name), bytes }.
 */
export function findOutput(cwd, recipe, id, wanted) {
  const o = OUTPUTS[id];
  const typeDir = path.join(cwd, outputPath(recipe, o.folder, id));
  let dir;
  if (wanted != null) {
    if (!versions(typeDir).includes(Number(wanted))) throw new Error(`There is no version v-${wanted} of the ${o.label} for ${recipe}. Made so far: ${versions(typeDir).map((n) => `v-${n}`).join(', ') || 'none'}.`);
    dir = path.join(typeDir, `v-${wanted}`);
  } else dir = latestVersion(typeDir);
  if (!dir) return null;
  let name = o.kind === 'video' ? videoFile(recipe, id) : `${id}.${o.ext}`;
  if (o.kind === 'video' && !fs.existsSync(path.join(dir, name))) name = `${id}.${o.ext}`; // a version made before the complete video was named by recipe
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) return null;
  const number = Number(path.basename(dir).slice(2));
  return { id, ...o, version: `v-${number}`, number, dir, file, rel: unix(path.relative(cwd, file)), name, bytes: fs.statSync(file).size };
}
