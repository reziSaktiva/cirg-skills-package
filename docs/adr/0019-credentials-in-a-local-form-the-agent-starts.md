# 0019. Credentials are typed in a local form the agent starts, never in the chat

Status: accepted. Supersedes the secrets path of ADR 0017 (credentials widget, paste into terminal) and ADR 0018 (values sent through the chat, `--from-file`). The `cirg auth --describe` and `--from-env` commands stay.

ADR 0018 put the editor's keys in the chat transcript, so the platform and the model could see them. That is not acceptable for the shared Ahrefs key. Research (December 2026) found no agent platform with a documented way for a chat widget to hand a secret to a local process without the model or the transcript being able to see it: a widget's only channel back is the message box (`sendPrompt`, `ui/message`), its network access is blocked by default, and calls an MCP App makes to its own server are proxied and logged by the host. Embedded browser panes are driven by the same agent's browser tools, and no vendor guarantees the agent cannot read a typed value. MCP's own rule for credentials is the same: use a link to a page outside the model's view, not a form in the conversation.

## Flow

1. The agent runs `npm run cirg:auth -- --serve <services>` in the background. It starts a one-off server on `127.0.0.1` (random port), opens the editor's browser and prints one link.
2. The editor types the keys in that page and presses Save. Values go from the browser to the process, are verified against Notion, Ahrefs or WordPress, and are written to `.env` only when the check passes. The page shows a tick or the reason per service and can be retried.
3. The server stops when every requested service is connected, on Finish later, or after 10 minutes. The agent reads only the ✓ and ✗ lines, then re-runs `cirg doctor`.
4. The setup skill may show a status widget (`connect-widget.html`) with each service's state and a link to the form. It has no input fields and holds no secret.

The non-secret fields (WordPress username, Notion database ID) are in the same form, so there is one place to type.

## Hardening

- Link token: 256 bits, works once, swapped for an HttpOnly, SameSite=Strict session cookie; the form needs the cookie.
- Exact `Host` check (DNS rebinding) and a required same-origin `Origin` on POST; urlencoded bodies only, capped at 20 KB, 30 attempts.
- `no-store`, `no-referrer`, `nosniff`, `X-Frame-Options: DENY` and a CSP with `default-src 'none'`.
- A secret is never rendered back into a page or put in an error message; the saved services are reported by name only.
- `.env` is written atomically (temp file and rename, mode 600) and is gitignored.

## Agent rules

The agent never opens the link, never uses browser, screenshot or page-reading tools on it, never reads `.env`, and never asks for a secret in chat. These are instructions; the only enforced layer is that the process never prints a value.

## Staging

- Stage A (this ADR): the form opens in the editor's default browser on every platform. The editor goes to a browser tab for a minute.
- Stage B (later): open the form in the app's own browser pane on the Claude Code tab and in VS Code, only where a control stops the agent reading it (a deny rule or hook on the pane's read tools; VS Code's Share with Agent gate) and a canary test (type a fake key, search the transcript, logs and tool output for it) passes on that platform.

## Trade-offs accepted

- The editor leaves the chat for a browser tab in Stage A, which ADR 0017 wanted to avoid. Keeping a secret out of the transcript matters more.
- The browser the link opens in may have an agent extension attached (for example Claude in Chrome). The setup skill cannot detect that; the guides say to use a normal browser window.
- A localhost listener is an attack surface; the hardening above covers the known cases (rebinding, cross-site requests, token leakage).

Rejected: a widget form that sends secrets through the message box (ADR 0018); a widget that posts to a local server (blocked by its sandbox); an MCP App calling an app-only tool (host logs the call, behavior differs per host, local servers do not render in Claude); a command the editor pastes into a terminal (editors must not run commands); a hosted credential service (keys would pass through a third party).
