# 0017. Credentials are entered in a widget inside the agent platform

Status: superseded by ADR 0019, then ADR 0020 (credentials are typed in a widget that copies them to the clipboard; a local command saves them). Earlier: the paste-into-terminal flow and the `--terminal` fallback were superseded by ADR 0018. Supersedes ADR 0002 and the browser-form part of ADR 0007 (the `cirg check` preflight stays). Replaces the "secrets stay in the local browser form" bullet of ADR 0015.

An editor must never have to leave their agent platform to connect an account. The local browser page that `cirg auth` used to open sent them to another application, so it is removed (`formServer`, `renderForm`, `openBrowser` and their tests).

The `cirg-setup` skill now draws a credentials widget in the chat from `skills/cirg-setup/references/credentials-widget.html`. The fields come from `cirg auth --describe`, which prints labels, help text and whether a service is connected, never a value. The editor fills it in and the widget builds one command for their shell (PowerShell or bash, detected). They copy it and paste it into the platform's own Terminal panel. The command is `npm run cirg:auth -- <services> --from-env`: it reads the values from environment variables set for that one command, verifies each service with a cheap call, and writes `.env` through the same `save()` as before. A rejected value saves nothing.

What the agent may and may not do:

- The widget never sends what is typed to the chat. Its only `sendPrompt` is the fixed text "I ran the command." (checked by `test/credentials-widget.test.mjs`).
- The agent never calls `read_widget_context` on it, never reads the Terminal panel after the paste (the pasted command is on screen), never runs the command itself, and never reads `.env`. It re-runs `cirg doctor`, which prints names and verdicts only.
- `cirg auth --terminal` (hidden prompts) stays as the fallback for a platform that has a terminal but no widget tool, or where Copy is blocked. A platform with neither is not supported for setup: the skill stops and never asks for a secret in chat.
- The "missing credential" hints (`fix` in `cirg check`, errors from the Notion, Ahrefs and WordPress clients) now say `Say "connect <service>"` instead of a command. The JSON shape is unchanged.

## Trade-offs accepted

- ADR 0015 rejected a form rendered in the chat because the typed values pass through the agent platform, so we cannot promise the platform's host never holds them. That is still true. What we can promise is that the model is never given them: the widget has no path to the chat, and the skill forbids reading the widget or the terminal.
- The copied command holds the real values. They live in the clipboard and, after the paste, in the shell history. The widget tells the editor to clear the clipboard. The command removes its temporary variables on Windows; on bash the variables exist only for that one command. The bash command starts with a space, so shells that ignore space-led lines (`HISTCONTROL=ignorespace`, `HIST_IGNORE_SPACE`) keep it out of the history. The skill's rules about not reading the widget or the Terminal panel are instructions, not enforcement: the pasted command stays on screen in the panel. We do not clear the screen after the run, because that would also erase the result line ("saved and verified" or the reason it failed) the editor needs. The widget offers PowerShell and bash (Git Bash, Mac, Linux) and says cmd is not supported.
- The widget cannot write files, so a paste step remains. A widget cannot reach the disk or a local server: its sandbox only loads scripts from a few CDN hosts.
- Only platforms that can show a widget and have a Terminal panel (the Claude desktop app's Code tab) get the full flow.

Rejected: keeping the browser form (leaves the platform); having the widget hand the values to the agent to write `.env` (secrets enter the transcript); a local listener the widget posts to (blocked by the widget sandbox).
