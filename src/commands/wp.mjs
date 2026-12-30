import path from 'node:path';

import { createWp } from '../wp/client.mjs';
import { WP_URL } from '../services.mjs';
import { validateDraft } from '../wp/validate.mjs';
import { styleAdvice } from '../copy/check.mjs';
import { recentTexts } from '../copy/recent.mjs';
import { createDraft } from '../wp/create.mjs';
import { readDraft, linkIndex, tagIndex, wpLogin } from './draft-files.mjs';
import { writeRecord } from '../wp/record.mjs';
import { unix } from '../paths.mjs';

export default async function wp({ args, cwd }) {
  const [sub, file] = args;
  if ((sub !== 'validate' && sub !== 'create-draft') || !file) throw new Error('Usage: cirg wp validate|create-draft <draft.json>');
  const draft = readDraft(cwd, file);
  const index = linkIndex(cwd);
  const { errors, warnings } = validateDraft(draft, { linkIndex: index, tagIndex: tagIndex(cwd) });
  if (!index) warnings.push('reference/links.md not found: internal links were not checked.');

  if (sub === 'validate' || errors.length) {
    console.log(JSON.stringify({ ok: !errors.length, errors, warnings, style: styleAdvice(draft, { kind: 'recipe', recent: recentTexts(cwd, file) }) }, null, 2));
    return errors.length ? 1 : 0;
  }

  const result = await createDraft({ wp: createWp({ url: WP_URL, ...wpLogin(cwd) }), draft });
  result.warnings = [...warnings, ...result.warnings];
  // The image skill finds the post again by this record (ADR 0038). Without it the post is looked up by its slug.
  const recipe = /^projects\/([^/]+)\/draft\/[^/]+$/.exec(unix(path.relative(cwd, path.resolve(cwd, file))))?.[1];
  if (recipe && result.postId) {
    try {
      writeRecord(cwd, recipe, { postId: result.postId, recipeId: result.recipeId, slug: draft.slug || recipe, editUrl: result.editUrl, places: {} });
    } catch (e) {
      result.warnings.push(`The draft was made, but its record could not be saved (${e.message}).`);
    }
  }
  console.log(JSON.stringify(result, null, 2));
  return 0;
}
