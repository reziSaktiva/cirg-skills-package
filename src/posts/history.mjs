// What was already posted for a recipe, read from the buffer.json files in its version folders (record.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { OUTPUTS } from './outputs.mjs';
import { outputPath, versions } from '../paths.mjs';
import { readRecord } from './record.mjs';

/**
 * Every recorded post of the recipe, oldest output first: the entry plus { output, version: 'v-N', number, dir }.
 * Sorted by output (reel, story, full, pinterest, instagram-post), then version, then the order recorded.
 */
export function recipePosts(cwd, recipe) {
  const all = [];
  for (const [id, o] of Object.entries(OUTPUTS)) {
    const typeDir = path.join(cwd, outputPath(recipe, o.folder, id));
    for (const number of versions(typeDir)) {
      const dir = path.join(typeDir, `v-${number}`);
      for (const post of readRecord(dir).posts) all.push({ ...post, output: id, version: `v-${number}`, number, dir });
    }
  }
  return all;
}

/** True when the recipe has an output folder at all (a typo in the recipe name is not "nothing posted yet"). */
export const hasRecipe = (cwd, recipe) => fs.existsSync(path.join(cwd, 'output', recipe));
