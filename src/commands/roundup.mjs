// cirg roundup find|read|validate, for cirg-create-roundup-draft. find and read only read the site; validate only checks a file.
import fs from 'node:fs';
import path from 'node:path';

import { findForRoundup } from '../roundup/find.mjs';
import { readForRoundup } from '../roundup/read.mjs';
import { validateRoundup } from '../roundup/validate.mjs';
import { readDraft, linkIndex, tagIndex } from './wp.mjs';

const USAGE = 'Usage: cirg roundup find <search words or recipe links...> (one search per argument; quote a phrase) | read <post links...> | validate <roundup.json>';

export default async function roundup({ args, cwd }) {
  const [sub, ...rest] = args;
  if (!rest.length || !['find', 'read', 'validate'].includes(sub)) throw new Error(USAGE);
  if (sub === 'validate') {
    const article = readDraft(cwd, rest[0]);
    const index = linkIndex(cwd);
    const { errors, warnings } = validateRoundup(article, { linkIndex: index, tagIndex: tagIndex(cwd), fileExists: (f) => fs.existsSync(path.resolve(cwd, f)) });
    if (!index) warnings.push('reference/links.md not found: internal links were not checked.');
    console.log(JSON.stringify({ ok: !errors.length, errors, warnings }, null, 2));
    return errors.length ? 1 : 0;
  }
  const site = sub === 'read' ? readForRoundup : findForRoundup;
  console.log(JSON.stringify(await site(rest), null, 2));
  return 0;
}
