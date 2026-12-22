// cirg roundup find|read|validate|create-draft, for cirg-create-roundup-draft. find and read only read the site; validate only
// checks a file; create-draft is the one that writes, and only drafts.
import fs from 'node:fs';
import path from 'node:path';

import { loadEnv } from '../env.mjs';
import { createRoundupDraft } from '../roundup/create.mjs';
import { findForRoundup } from '../roundup/find.mjs';
import { readForRoundup } from '../roundup/read.mjs';
import { validateRoundup } from '../roundup/validate.mjs';
import { readDraft, linkIndex, tagIndex } from './wp.mjs';

const USAGE = 'Usage: cirg roundup find <search words or recipe links...> (one search per argument; quote a phrase) | read <post links...> | validate <roundup.json> | create-draft <roundup.json>';

export default async function roundup({ args, cwd }) {
  const [sub, ...rest] = args;
  if (!rest.length || !['find', 'read', 'validate', 'create-draft'].includes(sub)) throw new Error(USAGE);
  if (sub === 'validate' || sub === 'create-draft') {
    const article = readDraft(cwd, rest[0]);
    const index = linkIndex(cwd);
    const { errors, warnings } = validateRoundup(article, { linkIndex: index, tagIndex: tagIndex(cwd), fileExists: (f) => fs.existsSync(path.resolve(cwd, f)) });
    if (!index) warnings.push('reference/links.md not found: internal links were not checked.');
    if (sub === 'validate' || errors.length) {
      console.log(JSON.stringify({ ok: !errors.length, errors, warnings }, null, 2));
      return errors.length ? 1 : 0;
    }
    const env = loadEnv(cwd);
    const missing = ['WP_USER', 'WP_APP_PASSWORD'].filter((k) => !env[k]);
    if (missing.length) throw new Error(`Missing in .env: ${missing.join(', ')}. Say "connect wp" and your agent will open a form to connect it (cirg-setup skill).`);
    const result = await createRoundupDraft({ article, cwd, user: env.WP_USER, password: env.WP_APP_PASSWORD.replace(/\s+/g, ' ') });
    result.warnings = [...warnings, ...result.warnings];
    console.log(JSON.stringify(result, null, 2));
    return 0;
  }
  const site = sub === 'read' ? readForRoundup : findForRoundup;
  console.log(JSON.stringify(await site(rest), null, 2));
  return 0;
}
