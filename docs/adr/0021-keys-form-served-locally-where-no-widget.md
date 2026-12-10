# 0021. Where a chat widget is not available, the keys form is served from this computer

Status: accepted. Brings back the local form server dropped in ADR 0020, as a fallback only. ADR 0020's widget and clipboard flow stays the first choice where a widget can be shown.

## Why

Research (December 2026, `reports/`) found no single way to show a form in every AI coding tool. Only Claude apps and VS Code (MCP Apps) render inline HTML. Cursor and Grok Build show a saved HTML file in the chat, Cursor's browser restricts `file://` for pages the agent opens, and most terminal agents show text only. Nearly every tool with a browser pane opens `http://localhost`, and a printed link works everywhere. The `file://` page of ADR 0020 also left the keys on the clipboard, where Windows Clipboard History and Apple's Universal Clipboard can copy them.

## Flow

`cirg auth --serve [services]` starts a one-off server on `127.0.0.1` (random port) and prints a one-time link. The form is the same template as the widget. Save posts the marker text to that process (`POST /save`, `text/plain`), which writes `.env` through the same `--paste` code: no key goes through the clipboard, the page or the agent. The process prints only ✓ or ✗, ends after one Save with no failure, and otherwise after 10 minutes. If the post fails, the page falls back to the clipboard Save. A browser is opened only with `--open`.

The setup skill tries, in order: widget tool, saved HTML file in the chat (`--widget --out=`), `--serve` in the app's own browser pane or as a link for the user, and last the user running `--serve --open` in their own terminal. If the port cannot be opened (a sandboxed shell), `--serve` exits with a message naming the next two options.

## Hardening

Random port; one-time link swapped for an HttpOnly, SameSite=Strict session cookie; exact `Host` check (DNS rebinding) and a required same-origin `Origin` on POST; `text/plain` only, 20 KB cap, 30 attempts; `no-store`, `no-referrer`, `nosniff`, `X-Frame-Options: DENY`, and a CSP with a script nonce and `connect-src 'self'`. Replies carry service names and reasons only, never a value. `.env` is written atomically with mode 600.

## Accepted weak points

- The agent could read the page it opened. The skill forbids it; the rule is the protection, as in ADR 0020.
- A sandbox that blocks listening on a local port stops `--serve`; the skill then moves down the ladder. Which sandboxes block it was not verified.
- The served page script is a second template (`templates/keys-serve.js`) added only when served. The widget template keeps its test: no network call and no `sendPrompt`.
