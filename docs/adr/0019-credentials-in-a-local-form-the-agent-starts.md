# 0019. Credentials are typed in a local form the agent starts, never in the chat

Status: superseded by ADR 0020 (the keys form is a widget that copies to the clipboard; the local server, the guard hook and the sealed variant were dropped). Was: accepted. Supersedes the secrets path of ADR 0017 (credentials widget, paste into terminal) and ADR 0018 (values sent through the chat, `--from-file`). The `cirg auth --describe` and `--from-env` commands stay.

ADR 0018 put the editor's keys in the chat transcript, so the platform and the model could see them. That is not acceptable for the shared Ahrefs key. Research (December 2026) found no agent platform with a documented way for a chat widget to hand a secret to a local process without the model or the transcript being able to see it: a widget's only channel back is the message box (`sendPrompt`, `ui/message`), its network access is blocked by default, and calls an MCP App makes to its own server are proxied and logged by the host. Embedded browser panes are driven by the same agent's browser tools, and no vendor guarantees the agent cannot read a typed value. MCP's own rule for credentials is the same: use a link to a page outside the model's view, not a form in the conversation.

## Flow

1. The agent runs `npm run cirg:auth -- --serve --no-open <services>` in the background. It starts a one-off server on `127.0.0.1` (random port) and prints one link. The first time the link loads it prints `Form opened.`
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

The agent opens the link once, in the editor's own app (see Showing the form), then uses no other browser tool on that page (no reading, screenshots, typing, clicking, console or network), never reads `.env`, and never asks for a secret in chat. These are instructions; the only enforced layer is that the process never prints a value. Where the app's pane is the one the agent's browser tools drive, no platform guarantees the agent cannot read what is typed, so this rule is the only protection, and the guides say so.

## Showing the form (revised 10 December 2026)

The editor should not be sent to another app. The setup skill tries these in order and stops at the first that works. The helper's `Form opened.` line tells the agent whether a page loaded (a blank iframe looks the same as a working one to the agent). If it does not appear within about 10 seconds, the agent starts a fresh form (the link works once) and tries the next step.

1. In a chat widget or iframe. Only on a platform proven to load a page from `127.0.0.1`. In Claude chat it does not work: the widget sandbox blocks local pages (tested, 10 December 2026), and a form there could not hand a key to the CLI without the chat. Embedding would also need the form's `X-Frame-Options: DENY` loosened for that host only. Not built yet; the status-only widget stays.
2. In the app's own browser pane, opened by the agent's page-opening tool. Works on the Claude desktop Code tab.
3. In the editor's normal browser (`--serve` without `--no-open`). Works on every platform, including those with no pane.

This revises the earlier Stage A rule that the agent never opens the link. The trade-off is accepted by the project owner: in steps 2 the agent could read what is typed, and only the agent rule above stops it.

### Platform findings for steps 1 and 2

Research of 10 December 2026, from vendor docs and forum posts. Tested hands-on: only the Claude desktop Code tab pane (the form opened and rendered) and a chat iframe in Claude (blank). An iframe inside the chat message is not an option: MCP Apps (the standard for it) is optional and must be negotiated, only some hosts render it, and the pane next to the chat is the same one the agent's browser tools read.

| Platform | Pane opens localhost? | Control that could hide it from the agent | Status |
|---|---|---|---|
| VS Code (Integrated browser) | Yes | Share with Agent: an agent cannot read a page the user opened unless the user clicks Share; auto-declined in autopilot | Pane step; add a protection when its Share gate is confirmed by a canary test |
| Claude desktop, Code tab | Yes, no approval for localhost | None documented per tab. A deny rule or PreToolUse hook on every `mcp__Claude_Browser__*` read tool might work, if the app applies them to the pane | Pane step works (form opened and rendered here); add a deny rule and run a canary test |
| Claude desktop chat, Cowork | Not for servers Claude starts | `browserExternalPageTools` | No pane step (chat sandbox blocks local pages); use the normal browser |
| Claude Code CLI, IDE extensions, Gemini CLI, Codex CLI | No embedded pane | n/a | Pane step by rule only if it has a pane; otherwise the normal browser |
| Codex desktop | Yes | Per-site permissions and confirmations; no hide control | Pane step by rule only if it has a pane; otherwise the normal browser |
| Cursor / Grok Build | Yes | Approval modes and a block list; no hide control; a typed password showed in a snapshot (October 2026 report) | Pane step by rule only if it has a pane; otherwise the normal browser |
| Windsurf / Devin Desktop, OpenCode desktop | Yes | None documented | Pane step by rule only if it has a pane; otherwise the normal browser |
| Antigravity App | Yes, per-port approval | Masks sign-in and payment pages only | Pane step by rule only if it has a pane; otherwise the normal browser |

Still to do: a deny rule or hook for the Claude Code tab, and the canary test (type a fake key, search the transcript, logs and tool output for it) on each platform.

## Trade-offs accepted

- The editor leaves the chat for a browser tab in Stage A, which ADR 0017 wanted to avoid. Keeping a secret out of the transcript matters more.
- The browser the link opens in may have an agent extension attached (for example Claude in Chrome). The setup skill cannot detect that; the guides say to use a normal browser window.
- A localhost listener is an attack surface; the hardening above covers the known cases (rebinding, cross-site requests, token leakage).

Rejected: a widget form that sends secrets through the message box (ADR 0018); a widget that posts to a local server (blocked by its sandbox); an MCP App calling an app-only tool (host logs the call, behavior differs per host, local servers do not render in Claude); a command the editor pastes into a terminal (editors must not run commands); a hosted credential service (keys would pass through a third party).
