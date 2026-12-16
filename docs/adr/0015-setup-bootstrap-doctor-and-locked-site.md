# 0015. Agent-run setup, one doctor, locked WordPress site, no in-chat secret form

Status: accepted

- **Bootstrap prompt.** The README has one prompt an editor pastes into any agent opened on an empty folder. The agent checks Node (never installs system software silently), runs `init`, reads `AGENTS.md`, runs `cirg doctor`, then the `cirg-setup` skill. Git is no longer needed (ADR 0026); the prompt points at `guides/AGENT-SETUP.md`, the only install script (ADR 0024).
- **Agent files.** `init` writes `AGENTS.md` (the rules) and a pointer file for agents that do not read it (`CLAUDE.md`, `GEMINI.md`, Copilot, Cursor, Windsurf). Only a marked `cirg` block is added or refreshed; the user's own content in those files is kept.
- **`cirg doctor`** is the single readiness check (only for the jobs the editor chose, ADR 0025): Node, installed skills, `AGENTS.md`, `.env` ignored, then per skill the accounts (live), fonts, references, ffmpeg. It prints READY or NOT READY per skill with one fix each, names only, never values. `cirg check` stays as its building block.
- **WordPress site is fixed** to `https://wp.cookitrealgood.com` in code. `WP_URL` is no longer an input or a `.env` variable (an old value in `.env` is ignored).
- **Secrets**: this bullet is superseded by ADR 0017. The local browser form is replaced by a credentials widget in the chat; the agent still never reads the values.
- **Notion**: each editor creates their own internal integration and adds it to the keywords table (`guides/NOTION-SETUP.md`). Claude Code, Cursor and Codex now sign in to Notion's MCP instead; the integration is the fallback (ADR 0027). This replaces the shared Notion token of ADR 0005; the keyword data key (now Ahrefs, ADR 0016) stays shared.
