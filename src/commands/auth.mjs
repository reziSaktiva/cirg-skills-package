import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { loadEnv, writeEnvVars, ensureGitignore } from '../env.mjs';
import { SERVICES } from '../services.mjs';
import { IGNORED } from './init.mjs';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function renderForm(svc, { prefill = {}, error = '', action = '' } = {}) {
  const fields = svc.fields.map((f) => `
    <label>${esc(f.label)}
      <input name="${f.key}" type="${f.secret ? 'password' : 'text'}" autocomplete="off" spellcheck="false" required value="${f.secret ? '' : esc(prefill[f.key] ?? '')}">
      <small>${esc(f.help)}</small>
    </label>`).join('');
  return `<!doctype html><meta charset="utf-8"><title>CIRG: connect ${esc(svc.label)}</title>
<style>body{font:16px system-ui;max-width:34rem;margin:3rem auto;padding:0 1rem}label{display:block;margin:1.2rem 0}input{display:block;width:100%;padding:.5rem;margin:.3rem 0;font:inherit}small{color:#555}button{padding:.6rem 1.2rem;font:inherit}.err{background:#fde8e8;padding:.7rem;border-radius:6px}</style>
<h1>Connect ${esc(svc.label)}</h1>
<p>These values are saved only to the <code>.env</code> file on this computer. They are never shown in the chat.</p>
${error ? `<p class="err">${esc(error)}</p>` : ''}
<form method="post" action="${esc(action)}">${fields}<button type="submit">Save and test</button></form>`;
}

function openBrowser(url) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  try {
    spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  } catch {}
}

async function save(cwd, svc, values, verify) {
  if (verify) {
    const r = await svc.verify({ ...loadEnv(cwd), ...values });
    if (!r.ok) return { ok: false, reason: r.reason ?? 'The check failed.' };
  }
  writeEnvVars(cwd, values);
  ensureGitignore(cwd, IGNORED);
  return { ok: true };
}

export function formServer(svc, cwd, { verify = true, timeoutMs = 10 * 60 * 1000, open = true } = {}) {
  const token = crypto.randomBytes(16).toString('hex');
  return new Promise((resolve, reject) => {
    let server;
    const finish = (fn, v) => { clearTimeout(timer); server.close(); server.closeAllConnections?.(); fn(v); };
    const timer = setTimeout(() => finish(reject, new Error('Timed out waiting for the form (10 minutes). Run the command again.')), timeoutMs);
    server = http.createServer(async (req, res) => {
      const port = server.address().port;
      const okHost = req.headers.host === `127.0.0.1:${port}` || req.headers.host === `localhost:${port}`;
      const path = `/${token}`;
      if (!okHost || req.url !== path) { res.writeHead(404).end(); return; }
      const page = (html, code = 200) => { res.writeHead(code, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(html); };
      if (req.method === 'GET') return page(renderForm(svc, { prefill: loadEnv(cwd), action: path }));
      if (req.method !== 'POST') { res.writeHead(405).end(); return; }
      const origin = req.headers.origin;
      if (origin && origin !== `http://${req.headers.host}`) { res.writeHead(403).end(); return; }
      let body = '';
      for await (const chunk of req) { body += chunk; if (body.length > 20000) { res.writeHead(413).end(); return; } }
      const form = new URLSearchParams(body);
      const values = {};
      for (const f of svc.fields) values[f.key] = (form.get(f.key) ?? '').trim();
      if (Object.values(values).some((v) => !v)) return page(renderForm(svc, { prefill: values, error: 'Please fill in every field.', action: path }), 400);
      const r = await save(cwd, svc, values, verify);
      if (!r.ok) return page(renderForm(svc, { prefill: values, error: `${r.reason} Nothing was saved. Check the value and try again.`, action: path }), 400);
      page('<!doctype html><meta charset="utf-8"><title>Saved</title><body style="font:16px system-ui;max-width:34rem;margin:3rem auto"><h1>Saved and verified</h1><p>You can close this tab and go back to your agent.</p>');
      finish(resolve, values);
    });
    server.listen(0, '127.0.0.1', () => {
      const url = `http://127.0.0.1:${server.address().port}/${token}`;
      console.log(`Opening a form in your browser to connect ${svc.label}.\nIf it does not open, visit:\n  ${url}`);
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

export default async function auth({ args, flags, cwd }) {
  const svc = SERVICES[args[0]];
  if (!svc) throw new Error(`Usage: cirg auth <${Object.keys(SERVICES).join('|')}> [--terminal] [--no-verify]`);
  const verify = !flags['no-verify'];
  if (!flags.terminal) {
    await formServer(svc, cwd, { verify });
  } else {
    const values = {};
    for (const f of svc.fields) {
      console.log(`${f.label}: ${f.help}`);
      values[f.key] = await askHidden('> ');
      if (!values[f.key]) throw new Error('Empty value. Nothing was saved.');
    }
    const r = await save(cwd, svc, values, verify);
    if (!r.ok) throw new Error(`${r.reason} Nothing was saved.`);
  }
  console.log(`${svc.label} saved to .env and verified.`);
  return 0;
}
