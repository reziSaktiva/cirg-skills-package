import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from '../env.mjs';
import { SERVICES, SKILL_SERVICES, SKILL_OPTIONAL_SERVICES, connectHint } from '../services.mjs';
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
  // Fish Audio users (VOICE_TOOL=fish) do not need ElevenLabs.
  const services = SKILL_SERVICES[skill]?.filter((s) => !(s === 'elevenlabs' && env.VOICE_TOOL === 'fish'));
  if (!services) throw new Error(`Unknown skill "${skill}". Known: ${Object.keys(SKILL_SERVICES).join(', ')}`);
  const missing = [];
  const invalid = [];
  const notes = []; // services that passed but could not be fully confirmed
  for (const name of services) {
    const svc = SERVICES[name];
    const absent = svc.fields.filter((f) => !env[f.key]).map((f) => f.key);
    if (absent.length) {
      missing.push({ service: name, vars: absent, fix: connectHint(name) });
      continue;
    }
    if (!offline) {
      const r = await svc.verify(env);
      if (!r.ok) invalid.push({ service: name, reason: r.reason ?? 'Check failed.', fix: connectHint(name) });
      else if (r.warning) notes.push({ service: name, warning: r.warning });
    }
  }
  const out = { skill, ok: !missing.length && !invalid.length, missing, invalid };
  if (notes.length) out.notVerified = notes;
  // Optional services never change `ok`; the skill reads this to know which steps it can offer.
  if (SKILL_OPTIONAL_SERVICES[skill]) {
    out.optional = [];
    for (const name of SKILL_OPTIONAL_SERVICES[skill]) {
      const svc = SERVICES[name];
      const absent = svc.fields.filter((f) => !env[f.key]).map((f) => f.key);
      const fix = connectHint(name);
      if (absent.length) { out.optional.push({ service: name, status: 'missing', vars: absent, fix }); continue; }
      const r = offline ? { ok: true } : await svc.verify(env);
      out.optional.push(r.ok ? { service: name, status: 'ready' } : { service: name, status: 'invalid', reason: r.reason ?? 'Check failed.', fix });
    }
  }
  if (skill === 'cirg-create-recipe-draft') {
    const status = referencesStatus(cwd);
    out.references = { status, fix: status === 'fresh' ? null : 'npm run cirg:references fetch' };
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
