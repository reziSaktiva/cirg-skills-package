# 0022. Ahrefs through an MCP key, called by the agent

Status: accepted (supersedes the Ahrefs access part of 0016)

The Ahrefs API key (`AHREFS_API_KEY`, API v3 called from the CLI) is replaced by an Ahrefs MCP key (`AHREFS_MCP_KEY`, still in `.env`). 0016 rejected the Ahrefs MCP because Ahrefs does not permit calling it from scripts; that stays true, so the agent calls the MCP tools itself and the CLI never calls Ahrefs.

- `cirg keywords estimate` prints what to fetch (`fetch`: keywords, countries, select, date range).
- The agent calls the MCP Keywords Explorer overview tool per country (and related-terms per seed) and saves the results as returned to a file (`{"overview": {"US": ...}}`, `{"related": {"<seed>": ...}}`).
- `cirg keywords run <list> <ahrefs.json>` and `related <list> <ahrefs.json>` only read that file (`src/ahrefs-data.mjs`); rules, ranking, results file and Notion are unchanged. The HTTP client `src/ahrefs.mjs` is gone.
- `cirg mcp install` adds the `ahrefs` server to `.mcp.json` (`?tools=keywords-explorer,subscription-info`). The key is read from `.env` by `cirg mcp ahrefs-header`, used as Claude Code's `headersHelper`; a `${AHREFS_MCP_KEY:-}` header covers a key set in the shell. `cirg init` runs the install for the agents chosen: `.mcp.json` for Claude Code and `.cursor/mcp.json` for Cursor (which has no helper, so the key must be in the environment Cursor starts from, as `AHREFS_MCP_KEY`). Other agents add the server by hand with the same URL and a Bearer header.
- The CLI no longer verifies the key (a ping would be a scripted call). The skill has the agent call the free `subscription-info` tool instead.

MCP calls use the same API units as the API (50 units minimum per call); the estimates stay estimates. Not verified against a live key: the exact MCP tool names and result shape, and whether `headersHelper` works in the editor's Claude Code version.
