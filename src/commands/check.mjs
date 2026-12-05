import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from '../env.mjs';
import { SERVICES, SKILL_SERVICES } from '../services.mjs';
import { missingFonts } from '../images/text.mjs';

const REFERENCE_MAX_AGE_DAYS = 7;

export function referencesStatus(cwd, now = Date.now()) {
  const dir = path.join(cwd, 'reference', 'articles');
  if (!fs.existsSync(dir) || !fs.existsSync(path.join(cwd, 'reference', 'tags.md'))) return 'missing';
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md'));
  if (!files.length) return 'missing';
  const newest = Math.max(...files.map((f) => fs.statSync(path.join(dir, f)).mtimeMs));
  return now - newest > REFERENCE_MAX_AGE_DAYS * 86400000 ? 'stale' : 'fresh';
}

export async function check(skill, { cwd, offline = false, env = loadEnv(cwd) }) {
  const services = SKILL_SERVICES[skill];
  if (!services) throw new Error(`Unknown skill "${skill}". Known: ${Object.keys(SKILL_SERVICES).join(', ')}`);
  const missing = [];
  const invalid = [];
  for (const name of services) {
    const svc = SERVICES[name];
    const absent = svc.fields.filter((f) => !env[f.key]).map((f) => f.key);
    if (absent.length) {
      missing.push({ service: name, vars: absent, fix: `npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git auth ${name}` });
      continue;
    }
    if (!offline) {
      const r = await svc.verify(env);
      if (!r.ok) invalid.push({ service: name, reason: r.reason ?? 'Check failed.', fix: `npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git auth ${name}` });
    }
  }
  const out = { skill, ok: !missing.length && !invalid.length, missing, invalid };
  if (skill === 'cirg-recipe-draft') {
    const status = referencesStatus(cwd);
    out.references = { status, fix: status === 'fresh' ? null : 'npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git references fetch' };
  }
  if (skill === 'cirg-image-edit') {
    const fonts = missingFonts();
    out.fonts = { missing: fonts, fix: fonts.length ? 'Put the files in skills/cirg-image-edit/assets/fonts/ (see its README.md).' : null };
    out.ok = out.ok && !fonts.length;
  }
  return out;
}

export default async function checkCommand({ args, flags, cwd }) {
  if (!args[0]) throw new Error('Usage: cirg check <skill> [--offline]');
  const result = await check(args[0], { cwd, offline: !!flags.offline });
  // Names of variables only, never values.
  console.log(JSON.stringify(result, null, 2));
  return result.ok ? 0 : 1;
}
