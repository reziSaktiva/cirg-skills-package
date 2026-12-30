// cirg roundup find|read|validate|create-draft, for cirg-create-roundup-draft. find and read only read the site; validate checks a
// file, its recipe IDs against the site; create-draft is the one that writes, and only drafts.

import { createRoundupDraft } from '../roundup/create.mjs';
import { findForRoundup } from '../roundup/find.mjs';
import { readForRoundup } from '../roundup/read.mjs';
import { validateRoundup, checkRecipeIds } from '../roundup/validate.mjs';
import { styleAdvice } from '../copy/check.mjs';
import { recentTexts } from '../copy/recent.mjs';
import { readDraft, linkIndex, tagIndex, restLogin } from './draft-files.mjs';

const USAGE = 'Usage: cirg roundup find <search words or recipe links...> (one search per argument; quote a phrase) | read <post links...> | validate <roundup.json> | create-draft <roundup.json>';

export default async function roundup({ args, cwd }) {
  const [sub, ...rest] = args;
  if (!rest.length || !['find', 'read', 'validate', 'create-draft'].includes(sub)) throw new Error(USAGE);
  if (sub === 'validate' || sub === 'create-draft') {
    const article = readDraft(cwd, rest[0]);
    const index = linkIndex(cwd);
    const { errors, warnings } = validateRoundup(article, { linkIndex: index, tagIndex: tagIndex(cwd), cwd });
    errors.push(...await checkRecipeIds(article?.items));
    if (!index) warnings.push('reference/links.md not found: internal links were not checked.');
    if (sub === 'validate' || errors.length) {
      console.log(JSON.stringify({ ok: !errors.length, errors, warnings, style: styleAdvice(article, { kind: 'roundup', recent: recentTexts(cwd, rest[0]) }) }, null, 2));
      return errors.length ? 1 : 0;
    }
    const result = await createRoundupDraft({ article, cwd, ...restLogin(cwd) });
    result.warnings = [...warnings, ...result.warnings];
    console.log(JSON.stringify(result, null, 2));
    return 0;
  }
  const site = sub === 'read' ? readForRoundup : findForRoundup;
  console.log(JSON.stringify(await site(rest), null, 2));
  return 0;
}
