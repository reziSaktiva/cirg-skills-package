# 0033. Ask the platform first, write one skill folder

Status: accepted (supersedes the "two skill folders" part of 0024; the tiers, host apps, `--agent` names and one work folder there stay)

ADR 0024 wrote both `.agents/skills` and `.claude/skills` on every install, and fell back to Claude when `init` could not tell which agent it ran in. An editor on Codex or Cursor ended up with a `.claude` folder, `CLAUDE.md` and `.mcp.json` they never asked for.

- **Platform first.** Nothing is written until the platform is known. The agent states it when it can identify itself; otherwise it asks the editor to choose from Claude Code, Codex, Cursor, Gemini, Copilot, Windsurf, OpenCode, Amp or other (other last, more than one allowed), then runs `init --agent <names>`.
- **No silent default.** `init` with no `--agent` keeps the agents already set up in the folder (marker files, as before; `.claude` and `.agents` alone do not count). With none found it exits with a message listing the choices and writes nothing.
- **One folder per platform.** Claude Code reads only `.claude/skills`; Codex, Cursor, Gemini, Copilot, Windsurf, OpenCode and Amp read `.agents/skills`. `init` writes only the folder the chosen platforms read, each once. The reason in 0024 still holds (Claude reads only its own folder); only the "every time" part changes.
- **Changing platform.** Running `init` again with a different platform writes the new folder and removes our skills (only the ones this package ships, by name) from the shared folder the new platform does not read, so an editor who switches from Claude Code to Codex does not keep a stale copy. A skill the editor wrote is never removed, and the old folder is deleted only when it is left empty. Choosing both Claude and another tool keeps both folders.
- **"Other".** Writes `AGENTS.md` and `.agents/skills`, and no Claude, Cursor or other tool-specific files (rules files, Claude settings, MCP configs).
- **Kept.** Our skills in the old per-agent folders (`.cursor/skills`, `.gemini/skills` and so on) are still removed, and skills the editor wrote are never touched.

## Considered Options

- Keep writing both folders and only skip the platform files. Rejected: the editor still gets a folder for a tool they do not use.
- Default to the shared folder when nothing is known. Rejected: it is the same silent guess in a different place, and Claude Code would then see no skills.
