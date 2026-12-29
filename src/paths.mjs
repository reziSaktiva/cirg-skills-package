// Where the tools read and write, in one place (ADR 0023):
//   footage/<recipe>/            raw photos, clips and voice-over: only read, never written
//   projects/<recipe>/           working material (plans, the draft JSON), overwritten in place
//   output/<recipe>/             finished work; images and videos keep every version in v-N/
import fs from 'node:fs';
import path from 'node:path';

export const FOOTAGE = 'footage';
export const PROJECTS = 'projects';
export const OUTPUT = 'output';

/** A path with / separators, for what is printed or written for the agent (the same on Windows). */
export const unix = (p) => p.split(path.sep).join('/');

/** The cut plan: projects/<recipe>/videos/ while it is worked on, and a copy in each video version's assets/. */
export const CUT_PLAN_FILE = 'cut-plan.json';

export const slugify = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** projects/<recipe>/<...parts>, relative to the work folder. */
export const projectPath = (recipe, ...parts) => path.join(PROJECTS, recipe, ...parts);
/** output/<recipe>/<...parts>, relative to the work folder. */
export const outputPath = (recipe, ...parts) => path.join(OUTPUT, recipe, ...parts);

export const KEYWORD_RUNS = path.join(PROJECTS, 'keyword-research');
export const KEYWORD_INDEX = path.join(OUTPUT, 'keywords-research.md');
/** The log of a skill: logs/<skill>/log.md under the work folder. */
export const logFile = (cwd, skill) => path.join(cwd, 'logs', skill, 'log.md');
export const draftFile = (recipe) => projectPath(recipe, 'draft', 'draft.json');
/** The recipe's WordPress post, and for each place the image version and Media library item set in it (ADR 0038). */
export const postRecordFile = (recipe) => projectPath(recipe, 'draft', 'wordpress.json');
/** The agent's placement plan, which image goes in which photo spot; and what the last preview was built from. */
export const placementFile = (recipe) => projectPath(recipe, 'draft', 'placement.json');
export const previewSnapshotFile = (recipe) => projectPath(recipe, 'draft', 'preview.json');
export const previewPageFile = (recipe) => outputPath(recipe, 'article', 'preview.html');

const VERSION = /^v-(\d+)$/;

/** The number of a version folder (".../v-3" -> 3). */
export const versionNumber = (versionDir) => Number(VERSION.exec(path.basename(versionDir))?.[1]);

/** The version numbers in a type folder (output/<recipe>/images/<type>), smallest first. */
export function versions(typeDir) {
  if (!fs.existsSync(typeDir)) return [];
  return fs.readdirSync(typeDir, { withFileTypes: true })
    .map((e) => e.isDirectory() && VERSION.exec(e.name))
    .filter(Boolean)
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b);
}

/** The newest v-N folder, or null when nothing was made yet. The highest number is always the latest. */
export function latestVersion(typeDir) {
  const v = versions(typeDir);
  return v.length ? path.join(typeDir, `v-${v[v.length - 1]}`) : null;
}

/** Makes and returns the next v-N folder. Old versions are never touched. */
export function newVersion(typeDir) {
  const v = versions(typeDir);
  const dir = path.join(typeDir, `v-${(v[v.length - 1] ?? 0) + 1}`);
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
  return dir;
}

/** Removes a version folder whose render failed, so no empty version is left and the highest number stays the latest. */
export const dropVersion = (dir) => fs.rmSync(dir, { recursive: true, force: true });

/**
 * The file names inside a video version folder. A reel or story is `<recipe>-<type>.mp4` (the complete video, with its
 * sounds) and `<recipe>-<type>-wo-sounds.mp4` (no music, no voice-over), for the reel, story and full video alike.
 */
export const videoFile = (recipe, type) => `${recipe}-${type}.mp4`;
export const videoWithoutSoundsFile = (recipe, type) => `${recipe}-${type}-wo-sounds.mp4`;

/**
 * The complete video inside a version folder, or null when it is not there. A version made before the complete video was
 * named by recipe holds `<type>.mp4`, so that name is tried second.
 */
export function findCompleteVideo(versionDir, recipe, type) {
  if (!versionDir) return null;
  for (const name of [videoFile(recipe, type), `${type}.mp4`]) {
    const file = path.join(versionDir, name);
    if (fs.existsSync(file)) return file;
  }
  return null;
}
