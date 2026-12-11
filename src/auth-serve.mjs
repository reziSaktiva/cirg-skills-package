import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadEnv } from './env.mjs';
import { SERVICES } from './services.mjs';
import { renderWidget, parsePaste, authFromEnv } from './commands/auth.mjs';

// The keys form served from this computer, for apps that cannot show a chat widget (ADR 0021).
// Save posts the form's marker text to this process, which writes .env exactly as `--paste` does, so no key goes through the clipboard or the agent.
// Access: random port on 127.0.0.1, a one-time link swapped for a session cookie, exact Host and Origin checks, a request cap and a 10 minute lifetime.
// Nothing secret is ever put in a page or a reply: only service names and reasons.

const SERVE_SCRIPT = fs.readFileSync(fileURLToPath(new URL('../templates/keys-serve.js', import.meta.url)), 'utf8');
const MAX_POSTS = 30;
const MAX_BODY = 20000;
const parseCookies = (h = '') => Object.fromEntries(h.split(';').map((p) => p.trim().split('=')).filter((p) => p[0]));

export const bindError = (e) => new Error(`Could not start a local form here (${e.code ?? e.message}); this app may block local servers. Use the clipboard form (--widget) or ask the editor to run the keys command in their own terminal.`);

// Resolves { saved, failed, skipped, reasons } after one Save that has no failure; rejects on timeout, too many attempts or a port that cannot be opened.
export function serveForm(names, cwd, { verify = false, timeoutMs = 10 * 60 * 1000, services = SERVICES, log = console.log, onLink } = {}) {
  const token = crypto.randomBytes(32).toString('hex');
  const session = crypto.randomBytes(32).toString('hex');
  let tokenUsed = false;
  let posts = 0;
  return new Promise((resolve, reject) => {
    let server;
    const finish = (fn, v) => { clearTimeout(timer); server.close(); server.closeIdleConnections?.(); setTimeout(() => server.closeAllConnections?.(), 1000).unref(); fn(v); }; // in-flight replies get a second to arrive
    const timer = setTimeout(() => finish(reject, new Error('Timed out waiting for the form (10 minutes). Run the command again.')), timeoutMs);
    server = http.createServer(async (req, res) => {
      const port = server.address().port;
      const host = req.headers.host;
      const nonce = crypto.randomBytes(16).toString('base64');
      const headers = {
        'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', connection: 'close',
        'content-security-policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
      };
      const reply = (code, extra = {}, body, after) => { res.writeHead(code, { ...headers, ...extra }); res.end(body, after); };
      const json = (code, obj, after) => reply(code, { 'content-type': 'application/json' }, JSON.stringify(obj), after);
      if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return reply(404); // DNS rebinding
      const url = req.url.split('?')[0];

      if (url === `/${token}`) { // first visit: the one-time token becomes a session cookie, then stops working
        if (req.method !== 'GET' || tokenUsed) return reply(404);
        tokenUsed = true;
        log('Form opened.');
        return reply(302, { location: '/form', 'set-cookie': `cirg_session=${session}; HttpOnly; SameSite=Strict; Path=/` });
      }
      if (parseCookies(req.headers.cookie).cirg_session !== session) return reply(404);

      if (url === '/form' && req.method === 'GET') {
        const html = renderWidget(names, loadEnv(cwd), { page: true, services }).replace('<script>', `<script nonce="${nonce}">`)
          + `<script nonce="${nonce}">\n${SERVE_SCRIPT}</script>`;
        return reply(200, { 'content-type': 'text/html; charset=utf-8' }, html);
      }
      if (url === '/save' && req.method === 'POST') {
        if (req.headers.origin !== `http://${host}`) return reply(403);
        if (!String(req.headers['content-type'] ?? '').startsWith('text/plain')) return reply(415);
        if (++posts > MAX_POSTS) return reply(429, {}, undefined, () => finish(reject, new Error('Too many attempts. Run the command again.')));
        let body = '';
        for await (const chunk of req) { body += chunk; if (body.length > MAX_BODY) return reply(413); }
        const parsed = parsePaste(body, names, services);
        if (!parsed) return json(400, { error: 'That did not look like the form. Reload the page and try again.' });
        let r;
        try { r = await authFromEnv(names, cwd, parsed.values, { verify, services }); } catch (e) { return json(500, { error: `Could not write .env: ${e.code ?? e.message}.` }); }
        for (const n of r.failed) log(`✗ ${services[n].label}: ${r.reasons[n]} Nothing saved. Waiting for another try in the form.`);
        if (!r.saved.length && !r.failed.length) return json(200, { saved: [], failed: [], done: false, error: 'No keys for these accounts were found in what was sent. Reload the page and try again.' });
        const done = r.saved.length > 0 && !r.failed.length;
        return json(200, {
          saved: r.saved.map((n) => services[n].label),
          failed: r.failed.map((n) => ({ label: services[n].label, reason: r.reasons[n] })),
          done,
        }, () => { if (done) finish(resolve, { ...r, ignored: parsed.ignored }); });
      }
      return reply(404);
    });
    server.on('error', (e) => finish(reject, bindError(e)));
    server.listen(0, '127.0.0.1', () => {
      const link = `http://127.0.0.1:${server.address().port}/${token}`;
      onLink?.(link);
      log(`Form ready. Open this link (it works once):\n  ${link}`);
    });
  });
}
