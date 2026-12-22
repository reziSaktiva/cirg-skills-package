import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from '../env.mjs';
import { createWp } from '../wp/client.mjs';
import { WP_URL } from '../services.mjs';
import { validateDraft, parseLinkIndex, parseTagIndex } from '../wp/validate.mjs';
import { createDraft } from '../wp/create.mjs';

export function readDraft(cwd, file) {
  if (!file) throw new Error('Usage: cirg wp validate|create-draft <draft.json>');
  try {
    return JSON.parse(fs.readFileSync(path.resolve(cwd, file), 'utf8'));
  } catch (e) {
    throw new Error(`Cannot read ${file} as JSON: ${e.message}`);
  }
}

export function linkIndex(cwd) {
  const f = path.join(cwd, 'reference', 'links.md');
  return fs.existsSync(f) ? parseLinkIndex(fs.readFileSync(f, 'utf8')) : null;
}

export function tagIndex(cwd) {
  const f = path.join(cwd, 'reference', 'tags.md');
  return fs.existsSync(f) ? parseTagIndex(fs.readFileSync(f, 'utf8')) : null;
}

export default async function wp({ args, cwd }) {
  const [sub, file] = args;
  if (sub !== 'validate' && sub !== 'create-draft') throw new Error('Usage: cirg wp validate|create-draft <draft.json>');
  const draft = readDraft(cwd, file);
  const index = linkIndex(cwd);
  const { errors, warnings } = validateDraft(draft, { linkIndex: index, tagIndex: tagIndex(cwd) });
  if (!index) warnings.push('reference/links.md not found: internal links were not checked.');

  if (sub === 'validate' || errors.length) {
    console.log(JSON.stringify({ ok: !errors.length, errors, warnings }, null, 2));
    return errors.length ? 1 : 0;
  }

  const env = loadEnv(cwd);
  const missing = ['WP_USER', 'WP_APP_PASSWORD'].filter((k) => !env[k]);
  if (missing.length) throw new Error(`Missing in .env: ${missing.join(', ')}. Say "connect wp" and your agent will open a form to connect it (cirg-setup skill).`);
  const result = await createDraft({ wp: createWp({ url: WP_URL, user: env.WP_USER, password: env.WP_APP_PASSWORD }), draft });
  result.warnings = [...warnings, ...result.warnings];
  console.log(JSON.stringify(result, null, 2));
  return 0;
}
