import { loadEnv } from '../env.mjs';
import { SERVICES } from '../services.mjs';
import { formServer, neededServices, save, isSet } from '../auth-form.mjs';

// cirg auth --serve [names] [--no-open]  start a one-off form on 127.0.0.1 where the editor types the keys. The values
//                                        go from the browser to this process, are verified and written to .env.
//                                        Prints a one-time link; opens the default browser unless --no-open.
// cirg auth --describe [names]     JSON: which services exist, which are connected, their fields. Never values.
// cirg auth <names> --from-env           read the fields from environment variables, verify, write .env (scripts and tests)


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

export default async function auth({ args, flags, cwd }) {
  const known = Object.keys(SERVICES);
  const usage = `Usage: cirg auth --serve [${known.join(' | ')} ...] [--no-open] | cirg auth --describe [${known.join(' | ')} ...] | cirg auth <${known.join(' | ')} ...> --from-env [--no-verify]  (with npm, flags go after --, e.g. npm run cirg:auth -- --serve wp)`;
  const wantAll = args.length === 0 || args.includes('all');
  const unknown = args.filter((a) => a !== 'all' && !SERVICES[a]);
  if (unknown.length) throw new Error(`Unknown service: ${unknown.join(', ')}. ${usage}`);
  const names = wantAll ? known : [...new Set(args)];
  const verify = !flags['no-verify'];

  if (flags.describe) {
    console.log(JSON.stringify({ services: describeServices(names, loadEnv(cwd)) }, null, 2));
    return 0;
  }

  if (flags.serve) {
    const explicit = !wantAll;
    if (!neededServices(names, loadEnv(cwd), explicit).length) {
      console.log('Every credential is already set. To change one, run: npm run cirg:auth -- --serve <service>');
      return 0;
    }
    const r = await formServer(names, cwd, { verify, explicit, open: !flags['no-open'] });
    for (const n of r.saved) console.log(`✓ ${SERVICES[n].label} saved to .env${verify ? ' and verified' : ''}.`);
    for (const n of r.pending) console.log(`- ${SERVICES[n].label} is still not connected.`);
    return r.failed.length || r.pending.length ? 1 : 0;
  }

  if (flags['from-env']) {
    const r = await authFromEnv(names, cwd, process.env, { verify });
    for (const n of r.saved) console.log(`✓ ${SERVICES[n].label} saved to .env${verify ? ' and verified' : ''}.`);
    for (const n of r.failed) console.log(`✗ ${SERVICES[n].label}: ${r.reasons[n]} Nothing saved.`);
    for (const n of r.skipped) console.log(`- ${SERVICES[n].label}: no values given, skipped.`);
    if (!r.saved.length && !r.failed.length) console.log(usage);
    return r.failed.length || !r.saved.length ? 1 : 0;
  }

  console.log(usage);
  return 1;
}
