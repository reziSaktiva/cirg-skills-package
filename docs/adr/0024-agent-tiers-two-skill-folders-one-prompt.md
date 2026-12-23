# 0024. Agent tiers, two skill folders, one paste-in prompt

Status: accepted (supersedes the skill folders of 0001 and the bootstrap bullet of 0015). Partly superseded by ADR 0033: `init` writes only the skill folder the chosen platform reads, and it no longer falls back to Claude. The tiers, host apps, `--agent` names and one work folder stay.

Editors are not developers, so they never type an install command: they paste one prompt into their agent, and the agent follows `guides/AGENT-SETUP.md`, the only install script. It runs every command and asks before it changes the system (installing Node). There is no `install.ps1` or `install.sh`: a second script would drift from the guide, and every supported agent can follow a guide.

- **Tiers.**
  - Tier 1: Claude Code (desktop and CLI), Codex and Cursor. Each release is smoke-tested on these.
  - Tier 2: Gemini CLI, GitHub Copilot in VS Code, OpenCode, Windsurf (Devin) and Amp. Their setup is written from each agent's docs and fixed when someone reports a problem.
  - Systems: Windows and macOS are fully supported; Linux is best effort.
- **Host apps**, such as T3 Code (an open-source app that runs several agents), Conductor, Superset, Claude Squad and Vibe Kanban, are not agents themselves. Setup installs for the agent running inside the app (`--agent claude` or `codex`). After setup, the editor starts a new session in the app so the agent loads the skills and MCP servers. The keys form uses `--paste` when the editor works from a phone or another device, where a local page cannot open. T3 Code running Claude Code or Codex is smoke-tested like Tier 1.
- **Two skill folders.** Every agent reads the same `SKILL.md` format. `.agents/skills` is read by Codex, Cursor, Gemini CLI, Copilot, OpenCode, Amp and Windsurf, and Claude Code reads only `.claude/skills`, so these are the two folders there are (ADR 0033 supersedes "writes exactly these two": `init` writes only the one the chosen platform reads, and removes our skills from the other). `init` deletes our skills from the old per-agent folders, so no agent lists a skill twice.
- **`--agent`** takes real agent names (`claude`, `codex`, `cursor`, `gemini`, `copilot`, `windsurf`, `opencode`, `amp`) and common aliases. It no longer picks skill folders, only each agent's rules file and MCP config. Without it, `init` keeps the agents already set up in the folder (ADR 0033: with none found it stops and asks, it no longer uses Claude).
- **One work folder per editor.** The folder holds the keys (`.env`), the skills and the work. An editor who uses several agents opens the same folder in each.

## Considered Options

- Copying the skills into each agent's own folder (`.cursor/skills`, `.gemini/skills` and so on). We did this, and dropped it: most agents now read `.agents/skills`, and the copies listed each skill twice.
- The interactive `skills` picker during install. Dropped: the editor had to know which agents they use, and pressing space in a terminal menu is a developer step.
- Native plugins for each agent (a Claude plugin, a Cursor extension). Not now: each needs its own packaging and its own updates, and a folder of skills already works in every agent.
