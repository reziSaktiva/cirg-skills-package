// Reads a found file: the scratch file the agent saves after reading Buffer (ADR 0032). One place for the three checks every
// assistant sub-command makes: the file exists, it is JSON, and it holds at least one of the lists the command needs.
import fs from 'node:fs';
import path from 'node:path';
import { readJsonFile } from '../json.mjs';

/**
 * @param cwd   the work folder
 * @param flag  the value of --found
 * @param opts  { hint: what to do when the file is missing, lists: the list names (one is enough), listHint: what to do when none is there }
 */
export function readFound(cwd, flag, { hint, lists, listHint }) {
  const file = path.resolve(cwd, flag);
  if (!fs.existsSync(file)) throw new Error(`The found file ${flag} does not exist. ${hint}`);
  let found;
  try { found = readJsonFile(file); } catch { throw new Error(`The found file ${flag} is not valid JSON.`); }
  if (!lists.some((l) => Array.isArray(found?.[l]))) {
    const names = lists.map((l) => `"${l}"`).join(' or ');
    throw new Error(`The found file ${flag} has no ${names} list. ${listHint}`);
  }
  return found;
}
