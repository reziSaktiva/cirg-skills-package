import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from '../env.mjs';
import { SERVICES, SKILL_SERVICES, SKILL_OPTIONAL_SERVICES, connectHint } from '../services.mjs';
import { missingFonts } from '../images/text.mjs';
import { readAgents } from '../chosen.mjs';
import { MCP_AGENTS, hasAhrefsMcp, needsEnv, keyInFile } from './mcp.mjs';

const REFERENCE_MAX_AGE_DAYS = 7;

export function referencesStatus(cwd, now = Date.now()) {
  const dir = path.join(cwd, 'reference', 'articles');
  if (!fs.existsSync(dir) || !fs.existsSync(path.join(cwd, 'reference', 'tags.md'))) return 'missing';
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md'));
  if (!files.length) return 'missing';
  const newest = Math.max(...files.map((f) => fs.statSync(path.join(dir, f)).mtimeMs));
  return now - newest > REFERENCE_MAX_AGE_DAYS * 86400000 ? 'stale' : 'fresh';
}

// Is the Ahrefs MCP wired up for each agent set up here? The CLI may not call Ahrefs (ADR 0022), so the key itself is
// confirmed by the agent's own subscription-info call; this checks what the CLI can see: the config files, and whether
// agents that cannot read .env see the same key as .env. `seen` is the key this process got from its agent.
export function ahrefsMcpStatus(cwd, { agents = readAgents(cwd), seen = process.env.AHREFS_MCP_KEY } = {}) {
  // Installs older than cirg.json's `agents`: check the files that exist.
  const list = agents ?? Object.keys(MCP_AGENTS).filter((a) => hasAhrefsMcp(cwd, a));
  const issues = [];
  const missing = list.filter((a) => hasAhrefsMcp(cwd, a) === false);
  if (missing.length) issues.push({ what: `Ahrefs MCP not added for ${missing.join(', ')}`, fix: `npm run cirg:mcp -- install ${missing.join(' ')} (your agent runs it), then quit and reopen the agent.` });
  const envAgents = needsEnv(list);
  const key = keyInFile(cwd);
  // `seen` is the environment of the agent running this check, which may not be one of envAgents, so a mismatch is advice, not a failure.
  const advice = [];
  let env = 'not-needed';
  if (envAgents.length && key) {
    env = seen === key ? 'ok' : seen ? 'outdated' : 'missing';
    if (env !== 'ok') advice.push({
      what: `Ahrefs key ${env === 'missing' ? 'not set' : 'out of date'} for ${envAgents.join(', ')} (they cannot read .env)`,
      fix: 'Ask your agent to set it (it runs npm run cirg:mcp -- env and asks first), then quit and reopen the agent. Already done? Quit and reopen the agent.',
    });
  }
  const manual = list.includes('windsurf') ? ['windsurf'] : [];
  return { agents: list, env, manual, issues, advice };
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
  if (skill === 'cirg-keyword-research') {
    out.mcp = ahrefsMcpStatus(cwd);
    out.ok = out.ok && !out.mcp.issues.length;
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
