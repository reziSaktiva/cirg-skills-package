// Reading JSON the way editors' files arrive: a file saved on Windows may start with a byte order mark.
import fs from 'node:fs';

/** JSON.parse of a text, ignoring a leading byte order mark. Throws the SyntaxError for text that is not JSON. */
export const parseJson = (text) => JSON.parse(String(text).replace(/^\uFEFF/, ''));

/** The parsed JSON of a file. Throws when the file is missing or is not JSON; callers choose what to say. */
export const readJsonFile = (file) => parseJson(fs.readFileSync(file, 'utf8'));
