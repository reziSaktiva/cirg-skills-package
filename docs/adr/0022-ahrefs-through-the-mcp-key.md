# 0022. Ahrefs through an MCP key, called by the agent

Status: accepted (supersedes the Ahrefs access part of 0016)

The Ahrefs API key (`AHREFS_API_KEY`, API v3 called from the CLI) is replaced by an Ahrefs MCP key (`AHREFS_MCP_KEY`, still in `.env`). 0016 rejected the Ahrefs MCP because Ahrefs does not permit calling it from scripts; that stays true, so the agent calls the MCP tools itself and the CLI never calls Ahrefs.

- `cirg keywords estimate` prints what to fetch (`fetch`: keywords, countries, select, date range).
- The agent calls the MCP Keywords Explorer overview tool per country (and related-terms per seed) and saves the results as returned to a file (`{"overview": {"US": ...}}`, `{"related": {"<seed>": ...}}`).
- `cirg keywords run <list> <ahrefs.json>` and `related <list> <ahrefs.json>` only read that file (`src/ahrefs-data.mjs`); rules, ranking, results file and Notion are unchanged. The HTTP client `src/ahrefs.mjs` is gone.
- `cirg mcp install [agents]` (run by `cirg init` for the chosen agents) writes the `ahrefs` server into each agent's project file, keeping other entries and never writing the key (`src/commands/mcp.mjs`): Claude Code `.mcp.json` (key from `.env` through `cirg mcp ahrefs-header` as `headersHelper`, plus a `${AHREFS_MCP_KEY:-}` header); Cursor `.cursor/mcp.json` (`${env:AHREFS_MCP_KEY}`); VS Code `.vscode/mcp.json` (a `promptString` password input, so no environment variable); Codex `.codex/config.toml` (`bearer_token_env_var`, an appended block); Gemini CLI `.gemini/settings.json` (`httpUrl`, `$AHREFS_MCP_KEY`); OpenCode `opencode.json` (`{env:AHREFS_MCP_KEY}`). Only Claude Code and VS Code avoid the environment variable. Windsurf has no project MCP file, so it is manual (guides/START-HERE.md); the shared `.agents` folder maps to Codex.
- The CLI no longer verifies the key (a ping would be a scripted call). The skill has the agent call the free `subscription-info` tool instead.

MCP calls use the same API units as the API (50 units minimum per call); the estimates stay estimates. Not verified against a live key or a running agent (formats are from each agent's docs): whether Gemini CLI expands `$VAR` in `headers`, whether OpenCode's `{env:VAR}` works in headers for this server, whether Codex trusts a project `.codex/config.toml` for the editor, and the exact MCP tool names and result shape, and whether `headersHelper` works in the editor's Claude Code version.

## Addendum (December 2026): no local bridge; the key as an environment variable

We considered a local `cirg mcp ahrefs` bridge, a small server in the CLI that reads the key from `.env` and forwards each agent's requests to Ahrefs, so that no agent needs an environment variable. We dropped it: a script calling the Ahrefs MCP endpoint is exactly what Ahrefs' terms do not permit. Each agent's own MCP client stays the only thing that talks to Ahrefs.

- Agents that cannot read `.env` (Cursor, Codex, Gemini CLI, OpenCode) get `AHREFS_MCP_KEY` as an environment variable. The agent asks first, then runs `cirg mcp env` (`src/os-env.mjs`). The key goes from `.env` to the system without passing through the agent or any command line. The value is copied at that moment, so the editor runs it again after changing the key.
  - Windows: a user variable.
  - macOS: `launchctl setenv`, plus a login item and a `~/.zprofile` block that read `.env` at login.
  - Linux: a `~/.profile` block, plus `~/.bash_profile` when that file exists.

  `cirg mcp env --remove` undoes it.
- The doctor checks what the CLI can see: each set-up agent's MCP file has the `ahrefs` server (parsed as JSON under the agent's own key), and the key this process sees matches `.env`. A mismatch is advice, not a failure, because the doctor runs inside one agent and cannot see the others' environment. The key itself is confirmed by the agent's free `subscription-info` call.
