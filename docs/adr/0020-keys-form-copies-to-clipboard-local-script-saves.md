# 0020. Keys are typed in a form that only copies them; a local listener saves them

Status: accepted; a local form server returns as a fallback in ADR 0021. Supersedes ADR 0019 (local form server, `cirg guard` hook) and the sealed-message variant tried on the branch before this one.

## Why

The editor must be able to enter keys without leaving the chat, with no terminal, while the agent never sees a value. A chat widget cannot post to a local port and its only way back is `sendPrompt`, which writes into the message the model reads. So the widget must not send anything. The clipboard is the one channel both a widget and a local process can reach without the model in between.

## Flow

1. The agent runs `cirg auth --widget <services>` and shows the printed HTML with its widget tool, unchanged. One template (`templates/keys-widget.html`) is filled from `SERVICES`, so a new platform gets its form automatically; the bulk form is the same template with every service.
2. Before showing it, the agent starts `cirg auth --watch <services>` in the background. The editor types the keys and presses **Save**. The widget puts `# cirg-env v1` and `KEY=value` lines on the clipboard and clears its own fields. It writes nothing into the chat (no `sendPrompt`). If the browser blocks clipboard writes in the widget, the text is shown selected for Ctrl/Cmd+C, with an "I copied it" button.
3. The listener polls the clipboard (every 0.5 s, up to 10 minutes) and ignores anything without the marker. On the marker it reads the clipboard (`pbpaste`, `Get-Clipboard`, `wl-paste`/`xclip`/`xsel`), clears it at once, writes `.env` (mode 600) without calling any service, and prints ✓ or ✗ with no value. The skill then runs `cirg doctor`, the existing live check, so a wrong key is found there and the editor is asked to enter it again (`--verify` checks a service before writing); the agent is told when it ends. Without a background shell, `cirg auth --paste` does the same once, after the editor says they pressed Save.
4. Without a widget tool, `cirg auth --widget --file` writes the same form as a standalone page, opened in the app's own browser pane, or the normal browser if the app has none. No server listens on any port.

## Dropped

- The 127.0.0.1 form server and the one-time link.
- The guard hook that refused browser tools while the form ran, and the Read deny for the one-time key. `cirg init` still adds `Read(./.env)` to Claude's deny list.
- The sealed message (RSA, setup-code window). No encryption is needed because the model is never in the path.

## Accepted weak points

- The widget code is written out by the model from a fixed template. Nothing enforces that it stays unchanged; the skill says so and a test checks the template has no network call and one fixed `sendPrompt`.
- The agent could read a widget's state (`read_widget_context`) or a browser page it opened. The skill forbids it; the widget clears its fields on Save, but the rule is the protection. The guard that blocked this in the browser pane was removed.
- While the keys wait on the clipboard, other programs and clipboard managers can read them. The window is short and `--paste` clears it.
- Linux needs `wl-clipboard`, `xclip` or `xsel`. Without one, `--paste` stops with a message and writes nothing.
- Whether Copy works inside each host's widget sandbox is checked per platform; the manual Ctrl/Cmd+C path covers a block.
