# 0018. The agent saves credentials from the widget; the editor never opens a terminal

Status: superseded by ADR 0019 (values no longer pass through the chat). Supersedes the paste-into-terminal flow, the `--terminal` fallback and the "model never sees the values" promise of ADR 0017.

In use, editors were still told to run `npm` commands in a terminal. The goal is that an editor never runs a command: the agent does everything, and credentials are entered in a widget inside the chat.

We tested whether the widget could post to a local helper the agent starts (`fetch` to `127.0.0.1`/`localhost`). It could not: the widget sandbox blocked it and the local server saw no request. So the only path from the widget to the agent is `sendPrompt`.

## Flow

- The widget (`skills/cirg-setup/references/credentials-widget.html`) puts a message holding a JSON block of `KEY: value` pairs in the message box. The editor presses Send.
- The agent writes that JSON to `.cirg-auth.json` and runs `npm run cirg:auth -- --from-file .cirg-auth.json`. The command verifies each service, writes `.env` through `save()`, and deletes the file whether or not it parsed. A file avoids shell quoting on Windows and keeps values off the command line.
- `cirg auth --terminal` and its hidden prompts are removed. With no widget tool the skill stops and says setup is not available on that platform.

## Trade-offs accepted

- The values are in the chat transcript, so the platform and the model see them. They are revocable keys and an application password. The skill tells the editor this before they submit, and the agent never repeats a value, never puts one on a command line and never reads `.env`.
- `--from-env` stays for scripts and tests.
