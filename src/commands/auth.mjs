import readline from 'node:readline/promises';
import { loadEnv, writeEnvVars, ensureGitignore } from '../env.mjs';
import { SERVICES } from '../services.mjs';
import { IGNORED } from './init.mjs';

// cirg auth --describe [names]     JSON: which services exist, which are connected, their fields. Never values.
// cirg auth <names> --from-env     read the fields from environment variables, verify, write .env
//                                  (what the credentials widget in the setup skill asks the editor to run)
// cirg auth [names] --terminal     hidden prompts in the terminal (fallback when no widget is available)

const isSet = (svc, env) => svc.fields.every((f) => env[f.key]);

// Verify then write one service. Returns { ok } or { ok: false, reason }.
async function save(cwd, svc, values, verify) {
  if (verify) {
    const r = await svc.verify({ ...loadEnv(cwd), ...values });
    if (!r.ok) return { ok: false, reason: r.reason ?? 'The check failed.' };
  }
  writeEnvVars(cwd, values);
  ensureGitignore(cwd, IGNORED);
  return { ok: true };
}

// Which services need credentials. `explicit` services are always asked for; otherwise only the ones not set yet.
export function neededServices(names, env, explicit, services = SERVICES) {
  return explicit ? [...names] : names.filter((n) => !isSet(services[n], env));
}

// What the credentials widget needs to draw its fields. Field names and help text only, never a value.
export function describeServices(names, env, services = SERVICES) {
  return names.map((name) => {
    const svc = services[name];
    return {
      name,
      label: svc.label,
      connected: isSet(svc, env),
      fields: svc.fields.map((f) => ({ key: f.key, label: f.label, secret: !!f.secret, help: f.help })),
    };
  });
}

// Read each named service's fields from `processEnv`, verify, then write .env.
// A field that is not in `processEnv` falls back to what .env already holds, so a partial change still verifies.
// Returns { saved, failed, skipped }; reasons are printed by the caller, values never are.
export async function authFromEnv(names, cwd, processEnv, { verify = true, services = SERVICES } = {}) {
  const out = { saved: [], failed: [], skipped: [], reasons: {} };
  for (const name of names) {
    const svc = services[name];
    const given = {};
    for (const f of svc.fields) {
      const v = (processEnv[f.key] ?? '').trim();
      if (v) given[f.key] = v;
    }
    if (!Object.keys(given).length) { out.skipped.push(name); continue; }
    const have = loadEnv(cwd);
    const values = { ...given };
    for (const f of svc.fields) if (!values[f.key] && have[f.key]) values[f.key] = have[f.key];
    const missing = svc.fields.filter((f) => !values[f.key]).map((f) => f.key);
    if (missing.length) { out.failed.push(name); out.reasons[name] = `Missing: ${missing.join(', ')}.`; continue; }
    const r = await save(cwd, svc, values, verify);
    if (r.ok) out.saved.push(name); else { out.failed.push(name); out.reasons[name] = r.reason; }
  }
  return out;
}

function askHidden(prompt) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) return reject(new Error('No interactive terminal. Ask your agent to connect your accounts (the cirg-setup skill opens a credentials widget in the chat).'));
    process.stdout.write(prompt);
    let value = '';
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    const onData = (ch) => {
      for (const c of ch) {
        if (c === '\r' || c === '\n') { stdin.setRawMode(false); stdin.pause(); stdin.off('data', onData); process.stdout.write('\n'); return resolve(value.trim()); }
        if (c === '\u0003') { stdin.setRawMode(false); return reject(new Error('Cancelled.')); }
        if (c === '\u007f' || c === '\b') value = value.slice(0, -1); else value += c;
      }
    };
    stdin.on('data', onData);
  });
}

async function askVisible(prompt) {
  if (!process.stdin.isTTY) throw new Error('No interactive terminal. Ask your agent to connect your accounts (the cirg-setup skill opens a credentials widget in the chat).');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try { return (await rl.question(prompt)).trim(); } finally { rl.close(); }
}

async function terminalAuth(names, cwd, verify) {
  const out = { saved: [], failed: [], pending: [] };
  for (const name of names) {
    const svc = SERVICES[name];
    console.log(`\n${svc.label}`);
    const values = {};
    for (const f of svc.fields) {
      console.log(`${f.label}: ${f.help}`);
      values[f.key] = f.secret ? await askHidden('> ') : await askVisible('> ');
    }
    if (Object.values(values).some((v) => !v)) { console.log(`✗ ${svc.label}: empty value, nothing saved.`); out.failed.push(name); continue; }
    const r = await save(cwd, svc, values, verify);
    if (r.ok) out.saved.push(name); else { console.log(`✗ ${svc.label}: ${r.reason} Nothing saved.`); out.failed.push(name); }
  }
  return out;
}

export default async function auth({ args, flags, cwd }) {
  const known = Object.keys(SERVICES);
  const usage = `Usage: cirg auth --describe [${known.join(' | ')} ...] | cirg auth <${known.join(' | ')} ...> --from-env [--no-verify] | cirg auth [names] --terminal  (with npm, flags go after --, e.g. npm run cirg:auth -- wp --from-env)`;
  const wantAll = args.length === 0 || args.includes('all');
  const unknown = args.filter((a) => a !== 'all' && !SERVICES[a]);
  if (unknown.length) throw new Error(`Unknown service: ${unknown.join(', ')}. ${usage}`);
  const names = wantAll ? known : [...new Set(args)];
  const verify = !flags['no-verify'];

  if (flags.describe) {
    console.log(JSON.stringify({ services: describeServices(names, loadEnv(cwd)) }, null, 2));
    return 0;
  }

  if (flags['from-env']) {
    const r = await authFromEnv(names, cwd, process.env, { verify });
    for (const n of r.saved) console.log(`✓ ${SERVICES[n].label} saved to .env${verify ? ' and verified' : ''}.`);
    for (const n of r.failed) console.log(`✗ ${SERVICES[n].label}: ${r.reasons[n]} Nothing saved.`);
    for (const n of r.skipped) console.log(`- ${SERVICES[n].label}: no values given, skipped.`);
    if (!r.saved.length && !r.failed.length) console.log(usage);
    return r.failed.length || !r.saved.length ? 1 : 0;
  }

  if (!flags.terminal && !process.stdin.isTTY) {
    console.log('Accounts are connected through the cirg-setup skill: ask your agent to set you up. It shows a credentials widget, and the person pastes the command it builds: npm run cirg:auth -- <notion|ahrefs|wp ...> --from-env (npm run cirg:auth -- --describe lists the fields). Without a terminal this command cannot ask for values.');
    return 1;
  }

  const needs = neededServices(names, loadEnv(cwd), !wantAll);
  if (!needs.length) {
    console.log('Every credential is already set. To change one, ask your agent to connect it again.');
    return 0;
  }
  const r = await terminalAuth(needs, cwd, verify);
  for (const n of r.saved) console.log(`✓ ${SERVICES[n].label} saved to .env${verify ? ' and verified' : ''}.`);
  return r.failed.length ? 1 : 0;
}
