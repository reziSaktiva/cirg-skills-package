// What the commands that validate and send a draft file share.
import fs from 'node:fs';
import path from 'node:path';

import { loadEnv } from '../env.mjs';
import { parseLinkIndex, parseTagIndex } from '../wp/validate.mjs';

export function readDraft(cwd, file) {
  try {
    return JSON.parse(fs.readFileSync(path.resolve(cwd, file), 'utf8'));
  } catch (e) {
    throw new Error(`Cannot read ${file} as JSON: ${e.message}`);
  }
}

const reference = (cwd, name, parse) => {
  const f = path.join(cwd, 'reference', name);
  return fs.existsSync(f) ? parse(fs.readFileSync(f, 'utf8')) : null;
};
export const linkIndex = (cwd) => reference(cwd, 'links.md', parseLinkIndex);
export const tagIndex = (cwd) => reference(cwd, 'tags.md', parseTagIndex);

// The sign-in for core REST: an application password is shown with spaces, which are sent as single ones.
export function restLogin(cwd) {
  const { user, password } = wpLogin(cwd);
  return { user, password: password.replace(/\s+/g, ' ') };
}

// The editor's WordPress sign-in from .env.
export function wpLogin(cwd) {
  const env = loadEnv(cwd);
  const missing = ['WP_USER', 'WP_APP_PASSWORD'].filter((k) => !env[k]);
  if (missing.length) throw new Error(`Missing in .env: ${missing.join(', ')}. Say "connect wp" and your agent will open a form to connect it (cirg-setup skill).`);
  return { user: env.WP_USER, password: env.WP_APP_PASSWORD };
}
