import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { loadEnv, writeEnvVars, ensureGitignore } from '../env.mjs';
import { SERVICES } from '../services.mjs';
import { readClipboard, clearClipboard } from '../clipboard.mjs';
import { IGNORED } from './init.mjs';
import { readChosen, servicesFor } from '../chosen.mjs';

// The editor types keys in a widget (a form that sends nothing but to the clipboard), presses Save, and the keys sit on the clipboard.
// The agent already runs `cirg auth --watch` in the background (or `--paste` afterwards): this process reads the clipboard, verifies each service, writes .env,
// clears the clipboard and prints only ✓ or ✗. The keys are not sent to any service here: `cirg doctor` checks them next. The agent never sees a value (ADR 0020; `--serve`, ADR 0021).
//
// cirg auth --widget [names] --out=path             write the widget HTML to a file (creates folders), for apps that show saved HTML in the chat
// cirg auth --widget [names] [--file] [--open]     print the widget HTML for the services; with --file save it as a page and print
//                                                  its address (for apps with no widget tool). Never opens a browser unless --open.
// cirg auth --serve [names] [--open]              serve the form on 127.0.0.1 and print a one-time link; Save posts to this process (ADR 0021). --open opens the default browser
// cirg auth --watch [names] [--verify]             wait up to 10 minutes for the form's Save, then do what --paste does
// cirg auth --paste [names] [--verify]             read the clipboard, write .env, clear the clipboard (--verify checks each service first)

export const PASTE_MARKER = '# cirg-env v1';
const WIDGET_FILE = fileURLToPath(new URL('../../templates/keys-widget.html', import.meta.url));

export const isSet = (svc, env) => svc.fields.every((f) => env[f.key]);

// Verify then write one service. Returns { ok } or { ok: false, reason }.
export async function save(cwd, svc, values, verify) {
  if (verify) {
    const r = await svc.verify({ ...loadEnv(cwd), ...values });
    if (!r.ok) return { ok: false, reason: r.reason ?? 'The check failed.' };
  }
  writeEnvVars(cwd, values);
  ensureGitignore(cwd, IGNORED);
  return { ok: true };
}

// What the widget needs to draw its fields. Field names and help text only, never a value.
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

const jsonForScript = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

// The widget HTML for these services. A fragment for a chat widget;
// with `page: true` a full page that works on its own in a browser (it defines the colours a chat widget would supply).
export function renderWidget(names, env, { page = false, services = SERVICES } = {}) {
  const data = describeServices(names, env, services);
  const html = fs.readFileSync(WIDGET_FILE, 'utf8').replace('__SERVICES__', () => jsonForScript(data));
  if (!page) return html;
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CIRG: connect accounts</title>
<style>:root{--surface-2:#fff;--border:#d8d8d8;--bg-neutral:#f4f4f4;--text-secondary:#555;--text-muted:#777;--bg-success:#e3f4e8;--text-success:#0a6a2a;--bg-warning:#fff0d6;--text-warning:#8a4b00;--bg-danger:#fde8e8;--text-danger:#a01818}body{font:16px system-ui;margin:2rem 1rem}.sr-only{position:absolute;left:-9999px}</style>
${html}`;
}

// Read the fields of each named service from `processEnv`, verify, then write .env.
// A field that is not in `processEnv` falls back to what .env already holds, so a partial change still verifies.
// Returns { saved, failed, skipped, reasons }; reasons are printed by the caller, values never are.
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

// Parse what the widget copied: a marker line, then KEY=VALUE lines. Only keys of the named services are kept.
// Returns null when the text is not ours (so a clipboard that holds something else is never touched).
export function parsePaste(text, names, services = SERVICES) {
  const lines = String(text).split(/\r?\n/);
  if (lines[0]?.trim() !== PASTE_MARKER) return null;
  const allowed = new Set(names.flatMap((n) => services[n].fields.map((f) => f.key)));
  const values = {};
  let ignored = 0;
  for (const line of lines.slice(1)) {
    if (!line.trim()) continue;
    const i = line.indexOf('=');
    const key = i === -1 ? '' : line.slice(0, i).trim();
    if (allowed.has(key)) values[key] = line.slice(i + 1).trim(); else ignored++;
  }
  return { values, ignored };
}

// Read the clipboard, clear it as soon as it is recognised, then save (and verify first only when asked). Never returns a value.
export async function pasteFromClipboard(names, cwd, { verify = false, read = readClipboard, clear = clearClipboard, services = SERVICES } = {}) {
  const got = read();
  if (got.error) return { error: got.error };
  const parsed = parsePaste(got.text, names, services);
  if (!parsed) return { error: 'The clipboard has no keys from the form. Open the form, type the keys, press Save, then try again.', notOurs: true };
  // Clear only after the save ran, so a write error leaves the keys on the clipboard to try again.
  let r;
  try { r = await authFromEnv(names, cwd, parsed.values, { verify, services }); } catch (e) { return { error: `Could not write .env: ${e.code ?? e.message}. The keys are still on the clipboard.` }; }
  return { ...r, ignored: parsed.ignored, cleared: clear() };
}

// Wait for the form's Save: poll the clipboard until the marker text appears, then save it (once) and return.
// Anything else on the clipboard is left alone. Stops after `timeoutMs` or when the clipboard cannot be read.
export async function watchClipboard(names, cwd, { verify = false, intervalMs = 500, timeoutMs = 10 * 60 * 1000, read, clear, services = SERVICES } = {}) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const r = await pasteFromClipboard(names, cwd, { verify, read, clear, services });
    if (!r.error) return r;
    if (!r.notOurs) return r;
    if (Date.now() >= deadline) return { error: 'Timed out: nothing was saved from the form.' };
    await new Promise((x) => setTimeout(x, intervalMs));
  }
}

function openFile(file) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [file]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', file]] : ['xdg-open', [file]];
  try {
    spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  } catch { /* the path is printed too */ }
}

// No names: the services the chosen jobs need or can use (ADR 0025); every service when nothing is chosen yet. `all` always means every service.
export function defaultServices(args, chosen) {
  if (args.includes('all')) return Object.keys(SERVICES);
  if (args.length) return [...new Set(args)];
  return chosen ? servicesFor(chosen) : Object.keys(SERVICES);
}

export default async function auth({ args, flags, cwd }) {
  const known = Object.keys(SERVICES);
  const usage = `Usage: cirg auth --widget [${known.join(' | ')} ...] [--file] | cirg auth --serve [${known.join(' | ')} ...] [--open] | cirg auth --watch|--paste [${known.join(' | ')} ...] [--verify]  (with npm, flags go after --, e.g. npm run cirg:auth -- --watch)`;
  const unknown = args.filter((a) => a !== 'all' && !SERVICES[a]);
  if (unknown.length) throw new Error(`Unknown service: ${unknown.join(', ')}. ${usage}`);
  const names = defaultServices(args, readChosen(cwd));
  if (!names.length) {
    console.log('✓ The jobs you chose need no accounts. Nothing to connect.');
    return 0;
  }
  // Save and paste only write the keys; `cirg doctor` checks them afterwards. --verify checks each service first.
  const verify = !!flags.verify;

  if (flags.widget) {
    const env = loadEnv(cwd);
    if (typeof flags.out === 'string') {
      const out = path.resolve(cwd, flags.out);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, renderWidget(names, env), { mode: 0o600 });
      console.log(`Form saved to ${path.relative(cwd, out) || out}`);
      return 0;
    }
    if (!flags.file) { console.log(renderWidget(names, env)); return 0; }
    const file = path.join(os.tmpdir(), `cirg-keys-${crypto.randomBytes(6).toString('hex')}.html`);
    fs.writeFileSync(file, renderWidget(names, env, { page: true }), { mode: 0o600 });
    console.log(`Form page: ${pathToFileURL(file).href}`);
    if (flags.open) { openFile(file); console.log('Opened in the default browser.'); }
    return 0;
  }

  if (flags.serve || flags.paste || flags.watch) {
    let r;
    if (flags.serve) {
      const { serveForm } = await import('../auth-serve.mjs');
      try {
        r = await serveForm(names, cwd, { verify, onLink: (link) => { if (flags.open) openFile(link); } });
      } catch (e) { console.log(`✗ ${e.message}`); return 1; }
      r.cleared = true; // nothing went through the clipboard
    } else {
      r = flags.watch ? await watchClipboard(names, cwd, { verify }) : await pasteFromClipboard(names, cwd, { verify });
    }
    if (r.error) { console.log(`✗ ${r.error}`); return 1; }
    for (const n of r.saved) console.log(`✓ ${SERVICES[n].label} saved to .env${verify ? ' and verified' : ''}.`);
    for (const n of r.failed) console.log(`✗ ${SERVICES[n].label}: ${r.reasons[n]} Nothing saved.`);
    for (const n of r.skipped) console.log(`- ${SERVICES[n].label}: no keys given, skipped.`);
    if (r.saved.length && !verify) console.log('- Saved without a live check. Run npm run cirg:doctor to check them.');
    if (r.ignored) console.log(`- ${r.ignored} line(s) did not belong to these services and were ignored.`);
    if (!flags.serve) console.log(r.cleared ? '✓ Clipboard cleared.' : '- Could not clear the clipboard; ask the editor to copy something else.');
    return r.failed.length || !r.saved.length ? 1 : 0;
  }

  console.log(usage);
  return 1;
}
