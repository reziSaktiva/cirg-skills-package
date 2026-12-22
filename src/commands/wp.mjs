import { createWp } from '../wp/client.mjs';
import { WP_URL } from '../services.mjs';
import { validateDraft } from '../wp/validate.mjs';
import { createDraft } from '../wp/create.mjs';
import { readDraft, linkIndex, tagIndex, wpLogin } from './draft-files.mjs';

export default async function wp({ args, cwd }) {
  const [sub, file] = args;
  if ((sub !== 'validate' && sub !== 'create-draft') || !file) throw new Error('Usage: cirg wp validate|create-draft <draft.json>');
  const draft = readDraft(cwd, file);
  const index = linkIndex(cwd);
  const { errors, warnings } = validateDraft(draft, { linkIndex: index, tagIndex: tagIndex(cwd) });
  if (!index) warnings.push('reference/links.md not found: internal links were not checked.');

  if (sub === 'validate' || errors.length) {
    console.log(JSON.stringify({ ok: !errors.length, errors, warnings }, null, 2));
    return errors.length ? 1 : 0;
  }

  const result = await createDraft({ wp: createWp({ url: WP_URL, ...wpLogin(cwd) }), draft });
  result.warnings = [...warnings, ...result.warnings];
  console.log(JSON.stringify(result, null, 2));
  return 0;
}
