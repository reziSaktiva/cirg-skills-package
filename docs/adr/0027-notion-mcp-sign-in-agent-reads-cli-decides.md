# 0027. Notion through Notion's own MCP sign-in: the agent reads and writes, the CLI decides

Status: accepted (refines the Notion bullet of 0015)

Editors on Claude Code, Cursor or Codex connect Notion by signing in to Notion's MCP server (`https://mcp.notion.com/mcp`, OAuth) once in their agent. They no longer create an internal integration, copy its secret and add it to the keywords table. That was the slowest and most error-prone step of setup. The sign-in sees what the editor's own Notion account can see. `init` adds the `notion` server for these three agents. The editor pastes the table's link in chat, and `cirg notion table <link>` saves the ID in `.env` (it is not a secret).

The sign-in belongs to the agent, so the CLI has no token and cannot call Notion. With no `NOTION_TOKEN`:

1. `keywords notion`, `related-notion` and `lookup` exit 5 with the rows to read.
2. The agent reads them with its Notion tools into a found file.
3. Run again with `--found=<file>`, the same `pushToNotion` and `saveRelated` code runs against that file and prints the exact `writes`. These are the KD, SV and Country values, the full new Note text with its "Previous values" line, and the related-keyword cell after the editor chose add or replace.
4. The agent makes only those writes.

The rules stay in tested code (ADR 0009, 0016), and the agent never decides a value.

- **The token stays as the fallback.** It is used by the Tier 2 agents, and by anyone whose sign-in fails. A saved `NOTION_TOKEN` always wins, and with it the CLI reads and writes Notion as before.
- **Readiness.** With the MCP route, the doctor counts Notion as ready once the table is saved. The sign-in itself is confirmed by the agent, which fetches the table with its Notion tools. The CLI cannot see the sign-in.

## Considered Options

- The CLI signs in to Notion's MCP itself, with its own OAuth client. Dropped: it is a second sign-in, and it puts tokens on disk that the CLI would have to keep safe.
- The agent writes the rows by following rules in the skill text. Dropped: the Note line, the Country options and the add-or-replace merge would be done by the model, untested.
- Sign-in for every agent. Not now: Tier 2 agents' OAuth support for remote MCP servers is untested. They keep the token.

## Consequences

Not yet tried in a real sign-in. Still to check: how each agent signs in (Codex `codex mcp login notion`, Claude Code `/mcp`, Cursor settings), and how its Notion tools take the `set` values, in particular the multi-select Country column. Both are on the Tier 1 smoke checklist.
