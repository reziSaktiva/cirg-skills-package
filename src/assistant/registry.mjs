// Finds the pieces of `cirg assistant` by looking in folders, the way src/posts/registry.mjs does for `cirg posts`: a new
// sub-command is one new file in src/assistant/sub/ and no edit to a shared list.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NAME = /^[a-z0-9][a-z0-9-]*$/;

/** The names of the .mjs files in src/assistant/<folder>, sorted, without the extension. */
export function names(folder) {
  const dir = path.join(HERE, folder);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4)).filter((n) => NAME.test(n)).sort();
}

/** The default export of src/assistant/<folder>/<name>.mjs, or null when there is no such file. */
export async function load(folder, name) {
  if (!NAME.test(String(name)) || !names(folder).includes(name)) return null;
  return (await import(pathToFileURL(path.join(HERE, folder, `${name}.mjs`)).href)).default;
}
