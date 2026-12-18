---
name: cirg-assistant
description: Answer a Cook It Real Good editor's questions about where a recipe is and what to do next, in plain words, without changing anything. Use when an editor asks "where is <recipe>", "what's next for <recipe>", "what step is this recipe at", or how far a recipe has got.
---

# CIRG Assistant

The user is a content editor, not a developer: plain English, short answers, no raw JSON, command output or tool names unless asked. This skill is read-only. It is installed for every editor and is not a job they choose.

## Rules that never change

- It only reads. Never call a write tool: never `create_post`, `edit_post` or `delete_post` in Buffer, and never create, change or delete anything on the WordPress site (no write ability, no setting, no SEO change).
- It never writes a log row, because a question is not work. It saves an answer only when the editor asks ("save this"), and then to `output/insights/<date>-<topic>.md`.
- A fix you spot is proposed in one sentence, never made. The skill that owns the work does it, after the editor says yes (for example `cirg-schedule-posts` for a post).
- Do not read `.env`.

## Where is the recipe, and what is next

The recipe workflow has eight steps. Each shows as `done`, `not started`, `by hand` or `not tracked`:

| # | Step | Shown as | Done by |
| --- | --- | --- | --- |
| 1 | Keyword research | `not tracked` (its status lives in Notion) | `cirg-keyword-research` |
| 2 | The final recipe, cooked and tested | `by hand` | the team, on purpose |
| 3 | The article draft | `done` or `not started` | `cirg-create-recipe-draft` |
| 4 | Edit the images | `done` or `not started` | `cirg-image-edit` |
| 5 | Put the images into the draft | `by hand` | by hand for now |
| 6 | Post the images | `done` or `not started` | `cirg-schedule-posts` |
| 7 | Short video, then post it | `done` or `not started` | `cirg-create-short-videos`, `cirg-schedule-posts` |
| 8 | Full video, then post it | `done` or `not started` | `cirg-create-full-videos`, `cirg-schedule-posts` |

Steps 2 and 5 are done by hand on purpose: never say a skill is missing for them, and never guess step 1.

1. Run `npm run cirg:assistant -- progress <recipe>`. The recipe is its folder name (the focus keyword, like `air-fryer-garlic-bread`). It reads the work folder (logs, `output/<recipe>/`, the post records, the draft files) and checks the site for the live article. It writes nothing.
2. Show the eight steps in a short list with each status, and say what the post records show was posted and where (so nothing is posted twice). Then give the next step, name the skill that does it, and ask whether to go ahead. The next step comes from the command; do not work it out yourself.
3. Say whether the article is live (the command's `article`). A Pinterest pin waits until it is.
4. To see what Buffer shows posted for the article's link, and only when Buffer is connected (see below): read the posts with your Buffer read tools (`list_posts`, with the article's link in the search if it offers one), save them as `{ "posts": [ { "id", "service", "status", "dueAt" or "sentAt", "text" } ] }` in `projects/insights/progress-found.json` (overwrite it each time), and run the command again with `--found=projects/insights/progress-found.json`. It lists the posts whose text holds the article's link. Never match posts by a similar title.

Another editor's local work is not visible here, only this folder and the two team-wide checks (the site, and Buffer).

## Buffer, and which agents have it

Buffer is read through its own MCP server (`buffer`), signed in once in the agent, in Claude Code, Codex and Cursor only. When a question first needs Buffer and it is not added, offer "connect buffer" and follow `cirg-schedule-posts` for the same sign-in. On any other agent, still answer the progress question, and say in one plain sentence that Buffer data needs Claude Code, Codex or Cursor.

`npm run cirg:doctor` lists the sources the assistant can use (the WordPress login saved, the Buffer server added). A missing source only limits some answers; the assistant is never "not ready".
