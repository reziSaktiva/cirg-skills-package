// Finds the pieces of `cirg posts` by looking in folders, so a new network target, subcommand, prepare step or upload step is one new
// file and no edit to a shared list (see README.md).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NAME = /^[a-z0-9][a-z0-9-]*$/;

/** The names of the .mjs files in src/posts/<folder>, sorted, without the extension. */
export function names(folder) {
  const dir = path.join(HERE, folder);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4)).filter((n) => NAME.test(n)).sort();
}

/** The default export of src/posts/<folder>/<name>.mjs, or null when there is no such file. */
export async function load(folder, name) {
  if (!NAME.test(String(name)) || !names(folder).includes(name)) return null;
  return (await import(pathToFileURL(path.join(HERE, folder, `${name}.mjs`)).href)).default;
}

/** Every default export of a folder, in file-name order. */
export const loadAll = async (folder) => Promise.all(names(folder).map((n) => load(folder, n)));

/** The network targets (src/posts/targets/*.mjs); a target's id is its file name. */
export async function loadTargets() {
  const targets = await loadAll('targets');
  names('targets').forEach((n, i) => { if (targets[i].id !== n) throw new Error(`src/posts/targets/${n}.mjs must have the id "${n}" (it has "${targets[i].id}")`); });
  return targets;
}
