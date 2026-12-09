# 0015. Agent-run setup, one doctor, locked WordPress site, no in-chat secret form

Status: accepted

- **Bootstrap prompt.** The README has one prompt an editor pastes into any agent opened on an empty folder. The agent checks Node and Git (never installs system software silently), runs `init`, reads `AGENTS.md`, runs `cirg doctor`, then the `cirg-setup` skill.
- **Agent files.** `init` writes `AGENTS.md` (the rules) and a pointer file for agents that do not read it (`CLAUDE.md`, `GEMINI.md`, Copilot, Cursor, Windsurf). Only a marked `cirg` block is added or refreshed; the user's own content in those files is kept.
- **`cirg doctor`** is the single readiness check: Node, installed skills, `AGENTS.md`, `.env` ignored, then per skill the accounts (live), fonts, references, ffmpeg. It prints READY or NOT READY per skill with one fix each, names only, never values. `cirg check` stays as its building block.
- **WordPress site is fixed** to `https://wp.cookitrealgood.com` in code. `WP_URL` is no longer an input or a `.env` variable (an old value in `.env` is ignored).
- **Secrets stay in the local browser form** (ADR 0007). A form rendered inside the chat was rejected: values typed there pass through the agent platform and transcript, so we could not promise the model never sees them. The agent opens the local form and never reads `.env`.
- **Notion**: each editor creates their own internal integration and adds it to the keywords table (`guides/NOTION-SETUP.md`). This replaces the shared Notion token of ADR 0005; the keyword data key (now Ahrefs, ADR 0016) stays shared.
