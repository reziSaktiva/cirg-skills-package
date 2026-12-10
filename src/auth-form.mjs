import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { loadEnv, writeEnvVars, ensureGitignore } from './env.mjs';
import { SERVICES } from './services.mjs';
import { IGNORED } from './commands/init.mjs';

// A one-off form on 127.0.0.1 where an editor types credentials. The agent starts it and never sees what is typed:
// values go from the browser to this server, are verified against the service, and are written to .env.
// Only a pass or fail per service is returned to the caller. Nothing secret is ever echoed in a page or a message.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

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

// Which services the form must connect before it can close.
// `explicit` services are always asked for; otherwise only the ones not set yet.
export function neededServices(names, env, explicit, services = SERVICES) {
  return explicit ? [...names] : names.filter((n) => !isSet(services[n], env));
}

// state: { env, done: Set, errors: {name: msg}, prefill: {KEY: value}, action }
// Secret fields are never filled in again, whatever was typed or saved.
export function renderForm(names, { services = SERVICES, env = {}, done = new Set(), errors = {}, prefill = {}, action = '', notice = '' } = {}) {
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
      ${errors[name] ? `<p class="err">${esc(errors[name])} Nothing was saved for ${esc(svc.label)}.</p>` : ''}${fields}</section>`;
  }).join('');
  const saveValue = names.length > 1 ? 'all' : esc(names[0]); // one service: an empty Save asks for the missing fields
  return `<!doctype html><meta charset="utf-8"><title>CIRG: connect accounts</title>
<style>body{font:16px system-ui;max-width:36rem;margin:2.5rem auto;padding:0 1rem}section{border:1px solid #ddd;border-radius:8px;padding:0 1.2rem 1.2rem;margin:1.2rem 0}h2{font-size:1.15rem}label{display:block;margin:1rem 0}input{display:block;width:100%;padding:.5rem;margin:.3rem 0;font:inherit;box-sizing:border-box}small{color:#555}button{padding:.55rem 1.1rem;font:inherit;cursor:pointer}.primary{background:#111;color:#fff;border:0;border-radius:6px}.err{background:#fde8e8;padding:.7rem;border-radius:6px}.ok{color:#0a7a2f;font-size:.8rem;margin-left:.4rem}.todo{color:#a35b00;font-size:.8rem;margin-left:.4rem}.row{display:flex;gap:.8rem;align-items:center}</style>
<h1>Connect your accounts</h1>
${notice ? `<p class="err">${esc(notice)}</p>` : ''}<p>Type your keys here. They are saved on this computer, in the <code>.env</code> file, and checked with each service first. Fill in what you have and press <b>Save</b>. Accounts you leave empty are skipped. This page closes by itself when everything is connected.</p>
<form method="post" action="${esc(action)}"><button type="submit" name="submit" value="${saveValue}" formnovalidate tabindex="-1" aria-hidden="true" style="position:absolute;left:-9999px"></button>${sections}
<div class="row"><button type="submit" name="submit" value="${saveValue}" class="primary" formnovalidate>Save</button><button type="submit" name="submit" value="finish" formnovalidate>Finish later</button></div></form>`;
}

const donePage = ({ title, body }) => `<!doctype html><meta charset="utf-8"><title>Done</title><body style="font:16px system-ui;max-width:34rem;margin:3rem auto"><h1>${esc(title)}</h1><p>${body}</p>`;

export function openBrowser(url) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  try {
    spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  } catch { /* the link is printed too */ }
}

const SECURITY_HEADERS = {
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

const MAX_POSTS = 30;
const parseCookies = (h = '') => Object.fromEntries(h.split(';').map((p) => p.trim().split('=')).filter((p) => p[0]));

// Serves one local form for `names`. Resolves { saved, failed, pending } once every needed
// service is verified (the page and the server then close), or when the user picks "Finish later".
// Access: a random port on 127.0.0.1, a one-time link token that is swapped for a session cookie on first use,
// exact Host and Origin checks, a request cap, and a 10 minute lifetime.
export function formServer(names, cwd, { verify = true, timeoutMs = 10 * 60 * 1000, open = true, explicit = true, services = SERVICES, log = console.log } = {}) {
  const token = crypto.randomBytes(32).toString('hex');
  const session = crypto.randomBytes(32).toString('hex');
  let tokenUsed = false;
  let posts = 0;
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
      const host = req.headers.host;
      const reply = (code, headers = {}, body, after) => { res.writeHead(code, { ...SECURITY_HEADERS, connection: 'close', ...headers }); res.end(body, after); };
      const page = (html, code = 200, after) => reply(code, { 'content-type': 'text/html; charset=utf-8' }, html, after);
      const notFound = () => reply(404);
      if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return notFound(); // DNS rebinding
      const url = req.url.split('?')[0];

      // First visit: the one-time token is swapped for a session cookie, then it stops working.
      if (url === `/${token}`) {
        if (req.method !== 'GET' || tokenUsed) return notFound();
        tokenUsed = true;
        log('Form opened.'); // lets the agent tell a page that loaded from one that never did; carries no value
        return reply(302, { location: '/form', 'set-cookie': `cirg_session=${session}; HttpOnly; SameSite=Strict; Path=/` });
      }
      if (url !== '/form' || parseCookies(req.headers.cookie).cirg_session !== session) return notFound();

      const form = (prefill = {}, notice = '') => renderForm(names, { services, env: loadEnv(cwd), done, errors, prefill, action: '/form', notice });
      if (req.method === 'GET') return page(form());
      if (req.method !== 'POST') return reply(405);
      if (req.headers.origin !== `http://${host}`) return reply(403);
      if (!String(req.headers['content-type'] ?? '').startsWith('application/x-www-form-urlencoded')) return reply(415);
      if (++posts > MAX_POSTS) return reply(429, {}, undefined, () => finish(reject, new Error('Too many attempts. Run the command again.')));
      let body = '';
      for await (const chunk of req) { body += chunk; if (body.length > 20000) return reply(413); }
      const data = new URLSearchParams(body);
      const action = data.get('submit');
      if (action === 'finish') {
        return page(donePage({ title: 'Closed', body: 'Nothing else was saved. You can close this tab and ask the agent to connect your accounts again.' }), 200, () => finish(resolve, result()));
      }
      const targets = names.includes(action) ? [action] : names;
      const prefill = {};
      let typedAny = false;
      for (const name of targets) {
        const svc = services[name];
        const alreadySet = isSet(svc, loadEnv(cwd));
        const values = {};
        for (const f of svc.fields) {
          const v = (data.get(f.key) ?? '').trim();
          if (!f.secret) prefill[f.key] = v;
          if (v) values[f.key] = v;
        }
        // Untouched: nothing typed, or a saved service whose visible values and (empty) secrets are as saved.
        const saved = loadEnv(cwd);
        const blank = Object.keys(values).length === 0
          || (alreadySet && svc.fields.every((f) => (f.secret ? !values[f.key] : (values[f.key] ?? '') === (saved[f.key] ?? ''))));
        // A saved service the form was asked to connect only counts as connected once its saved values pass the check.
        const recheck = async () => {
          delete errors[name];
          const r = verify ? await svc.verify(loadEnv(cwd)) : { ok: true };
          if (r.ok) done.add(name); else { done.delete(name); errors[name] = r.reason ?? 'The check failed.'; }
        };
        if (!blank) typedAny = true;
        if (blank && action === 'all') { // bulk: skip services the user left untouched
          if (alreadySet && needs.includes(name)) await recheck();
          continue;
        }
        delete errors[name];
        if (blank && alreadySet) { await recheck(); continue; } // single-service Save with nothing typed: keep what is saved, if it still passes
        if (Object.keys(values).length < svc.fields.length) {
          // Fill gaps from what is already saved so a partial edit still verifies.
          for (const f of svc.fields) if (!values[f.key] && saved[f.key]) values[f.key] = saved[f.key];
        }
        if (Object.keys(values).length < svc.fields.length) { errors[name] = 'Please fill in every field.'; continue; }
        const r = await save(cwd, svc, values, verify);
        if (r.ok) done.add(name); else { done.delete(name); errors[name] = r.reason; }
      }
      if (needs.every((n) => done.has(n))) {
        return page(donePage({ title: 'All connected', body: 'You can close this tab and go back to the app.' }), 200, () => finish(resolve, result()));
      }
      const notice = action === 'all' && !typedAny && !Object.keys(errors).length ? 'Nothing to save yet. Fill in at least one account, or press Finish later.' : '';
      return page(form(prefill, notice), Object.keys(errors).length ? 400 : 200);
    });
    server.listen(0, '127.0.0.1', () => {
      const link = `http://127.0.0.1:${server.address().port}/${token}`;
      log(`Form ready to connect: ${needs.map((n) => services[n].label).join(', ')}.\nOpen this link (it works once):\n  ${link}`);
      if (open) openBrowser(link);
    });
  });
}
