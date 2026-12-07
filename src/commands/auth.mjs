import http from 'node:http';
import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { spawn } from 'node:child_process';
import { loadEnv, writeEnvVars, ensureGitignore } from '../env.mjs';
import { SERVICES } from '../services.mjs';
import { IGNORED } from './init.mjs';

// cirg auth                    every service that is not set yet, in one form
// cirg auth all                same
// cirg auth notion             one service
// cirg auth notion wp          several, one form
// Add --terminal for hidden prompts instead of the browser form.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const isSet = (svc, env) => svc.fields.every((f) => env[f.key]);

// state: { env, done: Set, errors: {name: msg}, prefill: {KEY: value}, action }
export function renderForm(names, { services = SERVICES, env = {}, done = new Set(), errors = {}, prefill = {}, action = '' } = {}) {
  const sections = names.map((name) => {
    const svc = services[name];
    const saved = done.has(name) || isSet(svc, env);
    const badge = done.has(name) ? '<span class="ok">Connected</span>' : saved ? '<span class="ok">Saved earlier</span>' : '<span class="todo">Not set</span>';
    const fields = svc.fields.map((f) => `
      <label>${esc(f.label)}
        <input name="${f.key}" type="${f.secret ? 'password' : 'text'}" autocomplete="off" spellcheck="false" ${saved ? '' : 'required'} placeholder="${saved && f.secret ? 'Saved. Leave blank to keep it.' : ''}" value="${f.secret ? '' : esc(prefill[f.key] ?? env[f.key] ?? '')}">
        <small>${esc(f.help)}</small>
      </label>`).join('');
    return `<section><h2>${esc(svc.label)} ${badge}</h2>
      ${errors[name] ? `<p class="err">${esc(errors[name])} Nothing was saved for ${esc(svc.label)}.</p>` : ''}${fields}
      <button type="submit" name="submit" value="${name}" formnovalidate>Save ${esc(svc.label)} only</button></section>`;
  }).join('');
  const bulk = names.length > 1 ? '<button type="submit" name="submit" value="all" class="primary" formnovalidate>Save all</button>' : '';
  return `<!doctype html><meta charset="utf-8"><title>CIRG: connect accounts</title>
<style>body{font:16px system-ui;max-width:36rem;margin:2.5rem auto;padding:0 1rem}section{border:1px solid #ddd;border-radius:8px;padding:0 1.2rem 1.2rem;margin:1.2rem 0}h2{font-size:1.15rem}label{display:block;margin:1rem 0}input{display:block;width:100%;padding:.5rem;margin:.3rem 0;font:inherit;box-sizing:border-box}small{color:#555}button{padding:.55rem 1.1rem;font:inherit;cursor:pointer}.primary{background:#111;color:#fff;border:0;border-radius:6px}.err{background:#fde8e8;padding:.7rem;border-radius:6px}.ok{color:#0a7a2f;font-size:.8rem;margin-left:.4rem}.todo{color:#a35b00;font-size:.8rem;margin-left:.4rem}.row{display:flex;gap:.8rem;align-items:center}a{color:#555}</style>
<h1>Connect your accounts</h1>
<p>Fill in one account and save it, or fill in several and use <b>Save all</b>. Values go only to the <code>.env</code> file on this computer, never to the chat. This page closes by itself when everything is connected.</p>
<form method="post" action="${esc(action)}"><button type="submit" name="submit" value="${names.length > 1 ? 'all' : esc(names[0])}" formnovalidate tabindex="-1" aria-hidden="true" style="position:absolute;left:-9999px"></button>${sections}
<div class="row">${bulk}<button type="submit" name="submit" value="finish" formnovalidate>Finish later</button></div></form>`;
}

const donePage = (lines) => `<!doctype html><meta charset="utf-8"><title>Done</title><body style="font:16px system-ui;max-width:34rem;margin:3rem auto"><h1>${lines.title}</h1><p>${lines.body}</p><script>setTimeout(function(){window.close()},900)</script>`;

function openBrowser(url) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  try {
    spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  } catch {}
}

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

// Which services the form must connect before it can close.
// `explicit` services are always asked for; otherwise only the ones not set yet.
export function neededServices(names, env, explicit, services = SERVICES) {
  return explicit ? [...names] : names.filter((n) => !isSet(services[n], env));
}

// Serves one local form for `names`. Resolves { saved, failed, pending } once every needed
// service is verified (the page and the server then close), or when the user picks "Finish later".
export function formServer(names, cwd, { verify = true, timeoutMs = 10 * 60 * 1000, open = true, explicit = true, services = SERVICES } = {}) {
  const token = crypto.randomBytes(16).toString('hex');
  const needs = neededServices(names, loadEnv(cwd), explicit, services);
  const done = new Set();
  const errors = {};
  return new Promise((resolve, reject) => {
    let server;
    const finish = (fn, v) => { clearTimeout(timer); server.close(); server.closeAllConnections?.(); fn(v); };
    const timer = setTimeout(() => finish(reject, new Error('Timed out waiting for the form (10 minutes). Run the command again.')), timeoutMs);
    const result = () => ({ saved: [...done], failed: Object.keys(errors), pending: needs.filter((n) => !done.has(n)) });
    server = http.createServer(async (req, res) => {
      const port = server.address().port;
      const okHost = req.headers.host === `127.0.0.1:${port}` || req.headers.host === `localhost:${port}`;
      const path = `/${token}`;
      if (!okHost || req.url !== path) { res.writeHead(404).end(); return; }
      const page = (html, code = 200, after) => {
        res.writeHead(code, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', connection: 'close' });
        res.end(html, after);
      };
      const form = (prefill = {}) => renderForm(names, { services, env: loadEnv(cwd), done, errors, prefill, action: path });
      if (req.method === 'GET') return page(form());
      if (req.method !== 'POST') { res.writeHead(405).end(); return; }
      const origin = req.headers.origin;
      if (origin && origin !== `http://${req.headers.host}`) { res.writeHead(403).end(); return; }
      let body = '';
      for await (const chunk of req) { body += chunk; if (body.length > 20000) { res.writeHead(413).end(); return; } }
      const data = new URLSearchParams(body);
      const action = data.get('submit');
      if (action === 'finish') {
        return page(donePage({ title: 'Closed', body: 'Nothing else was saved. Run <code>npm run cirg:auth</code> again to finish.' }), 200, () => finish(resolve, result()));
      }
      const targets = names.includes(action) ? [action] : names;
      const prefill = {};
      for (const name of targets) {
        const svc = services[name];
        const alreadySet = isSet(svc, loadEnv(cwd));
        const values = {};
        for (const f of svc.fields) {
          const v = (data.get(f.key) ?? '').trim();
          prefill[f.key] = v;
          if (v) values[f.key] = v;
        }
        // Untouched: nothing typed, or a saved service whose visible values and (empty) secrets are as saved.
        const saved = loadEnv(cwd);
        const blank = Object.keys(values).length === 0
          || (alreadySet && svc.fields.every((f) => (f.secret ? !values[f.key] : (values[f.key] ?? '') === (saved[f.key] ?? ''))));
        if (blank && action === 'all') { // bulk: skip services the user left untouched
          if (alreadySet && needs.includes(name)) done.add(name);
          continue;
        }
        delete errors[name];
        if (blank && alreadySet) { done.add(name); continue; } // "Save X only" with nothing typed: keep what is saved
        if (Object.keys(values).length < svc.fields.length) {
          // Fill gaps from what is already saved so a partial edit still verifies.
          const env = loadEnv(cwd);
          for (const f of svc.fields) if (!values[f.key] && env[f.key]) values[f.key] = env[f.key];
        }
        if (Object.keys(values).length < svc.fields.length) { errors[name] = 'Please fill in every field.'; continue; }
        const r = await save(cwd, svc, values, verify);
        if (r.ok) done.add(name); else { done.delete(name); errors[name] = r.reason; }
      }
      if (needs.every((n) => done.has(n))) {
        return page(donePage({ title: 'All connected', body: 'This tab will close. Go back to your terminal.' }), 200, () => finish(resolve, result()));
      }
      return page(form(prefill), Object.keys(errors).length ? 400 : 200);
    });
    server.listen(0, '127.0.0.1', () => {
      const url = `http://127.0.0.1:${server.address().port}/${token}`;
      console.log(`Opening a form in your browser to connect: ${needs.map((n) => services[n].label).join(', ')}.\nIf it does not open, visit:\n  ${url}`);
      if (open) openBrowser(url);
    });
  });
}

function askHidden(prompt) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) return reject(new Error('No interactive terminal. Use the form (omit --terminal) or edit .env by hand (see .env.example).'));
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
  if (!process.stdin.isTTY) throw new Error('No interactive terminal. Use the form (omit --terminal) or edit .env by hand (see .env.example).');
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
  const usage = `Usage: cirg auth [all | ${known.join(' | ')} ...] [--terminal] [--no-verify] [--no-open]  (with npm, flags go after --, e.g. npm run cirg:auth -- --terminal)`;
  const wantAll = args.length === 0 || args.includes('all');
  const unknown = args.filter((a) => a !== 'all' && !SERVICES[a]);
  if (unknown.length) throw new Error(`Unknown service: ${unknown.join(', ')}. ${usage}`);
  const names = wantAll ? known : [...new Set(args)];
  const explicit = !wantAll;
  const verify = !flags['no-verify'];

  const needs = neededServices(names, loadEnv(cwd), explicit);
  if (!needs.length) {
    console.log('Every credential is already set. To change one, run: npm run cirg:auth <service>');
    return 0;
  }

  const r = flags.terminal
    ? await terminalAuth(needs, cwd, verify)
    : await formServer(names, cwd, { verify, explicit, open: !flags['no-open'] });
  for (const n of r.saved) console.log(`✓ ${SERVICES[n].label} saved to .env${verify ? ' and verified' : ''}.`);
  for (const n of r.pending) console.log(`- ${SERVICES[n].label} is still not connected. Run: npm run cirg:auth ${n}`);
  return r.failed.length || r.pending.length ? 1 : 0;
}
