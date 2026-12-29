// Reading JSON the way editors' files arrive: a file saved on Windows may start with a byte order mark.
import fs from 'node:fs';
import path from 'node:path';

/** JSON.parse of a text, ignoring a leading byte order mark. Throws the SyntaxError for text that is not JSON. */
export const parseJson = (text) => JSON.parse(String(text).replace(/^\uFEFF/, ''));

/** The parsed JSON of a file. Throws when the file is missing or is not JSON; callers choose what to say. */
export const readJsonFile = (file) => parseJson(fs.readFileSync(file, 'utf8'));

/** The parsed JSON of a file, or null when it is missing or is not JSON. */
export const readJsonOrNull = (file) => {
  try { return readJsonFile(file); } catch { return null; }
};

/** Writes `value` as readable JSON, making the folder when needed. */
export const writeJsonFile = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
};
