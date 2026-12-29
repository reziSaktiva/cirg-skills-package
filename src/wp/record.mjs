// The recipe's record of its WordPress post: projects/<recipe>/draft/wordpress.json (ADR 0038).
import fs from 'node:fs';
import path from 'node:path';

import { postRecordFile } from '../paths.mjs';

/** -> the record, or null when there is none that names a post. */
export function readRecord(cwd, recipe) {
  try {
    const record = JSON.parse(fs.readFileSync(path.join(cwd, postRecordFile(recipe)), 'utf8'));
    return record?.postId ? record : null;
  } catch {
    return null;
  }
}

export function writeRecord(cwd, recipe, record) {
  const file = path.join(cwd, postRecordFile(recipe));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(record, null, 2));
}
