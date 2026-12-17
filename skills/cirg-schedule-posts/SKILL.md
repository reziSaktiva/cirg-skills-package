---
name: cirg-schedule-posts
description: Post a Cook It Real Good editor's finished reel, story, full video or images to Buffer as drafts, and schedule each one after the editor says yes. Use when an editor asks to post, schedule or share finished work on social media, or says "connect buffer" or "sign in to Buffer".
---

# CIRG Schedule Posts

The user is a content editor, not a developer: plain English, no raw JSON, tool names or command output unless asked; explain any problem in one sentence with what to do. Posting goes through Buffer's own MCP server (`buffer`, added to the project by `cirg init`), which the editor signs in to once in their agent. There is no Buffer key and nothing secret to type.

Buffer is for drafts: create a draft for each output, and schedule one only after the editor has seen its text, channel and time and said "yes, schedule" for that post. A published post cannot be taken back, and one sign-in reaches every channel on the account, so leave Buffer's publish-now option (`shareNow`) and `delete_post` alone, and keep your agent's approval prompts for Buffer on.

## Files

| File | Use |
| --- | --- |
| `guides/BUFFER-SETUP.md` | For the team lead: the Team account, the five channels, posting schedules, inviting editors. Point to it when the account or a channel is missing. |

## Step 1. Sign in and confirm

Run this the first time they ask to post, and again whenever a Buffer call says the sign-in is missing or has expired. Done when `get_account` has returned their account.

1. Check the server is in this folder: `npm run cirg:check cirg-schedule-posts`. If it says Buffer is not added, run `npm run cirg:mcp -- buffer` and tell them to quit and reopen the agent. If it says to use Claude Code, Codex or Cursor, tell them posting works only in those three, and offer to continue there.
2. Sign in once, in the agent you are:
   - **Claude Code:** quit and reopen it so it loads the `buffer` server (approve it if asked), then type `/mcp`, pick `buffer`, Authenticate, and click Allow in the browser.
   - **Codex:** run `codex mcp login buffer` yourself; their browser opens and they click Allow.
   - **Cursor:** quit and reopen, then Cursor Settings, MCP (Tools & MCP), `buffer`, Connect (or "Needs login"), and Allow.
   - If the project's `buffer` entry offers no sign-in, add Buffer the way Buffer documents it, then sign in the same way: Claude Code `claude mcp add --transport http buffer https://mcp.buffer.com/mcp`; Codex `codex mcp add buffer --url https://mcp.buffer.com/mcp`; Cursor the Buffer plugin from Cursor's marketplace. Ask first.
3. Confirm: call Buffer's `get_account` and tell them in one line which Buffer account it is. Then call `list_channels` and name the channels connected (read only). Say plainly if one of the five (Instagram, Facebook, TikTok, YouTube, Pinterest) is missing: the team lead connects it (`guides/BUFFER-SETUP.md`).

Claim "Buffer is connected" only after `get_account` has succeeded: the doctor shows the server is added, never that the sign-in worked.

## When it fails

Say what happened in one sentence, then the one thing to do.

| What you see | Tell the editor |
| --- | --- |
| No `buffer` tools in your list | "Buffer is not loaded yet. Quit and reopen the agent, then try again." Still none: run Step 1.1. |
| The browser page ends in an error, or the sign-in loops | "Buffer did not accept the sign-in. Sign in to buffer.com in your browser first, then try again." |
| `get_account` says unauthorized or expired | "Your Buffer sign-in ran out. Let's sign in again." Repeat Step 1.2. |
| The account is not the team's | "That is a different Buffer account. Sign out of it in your browser, and sign in with your work email." Repeat Step 1.2. |
| You cannot reach any account, or they have none | "The team lead has to invite you to our Buffer team (guides/BUFFER-SETUP.md)." |
| A later upload says the permission is missing | "Buffer needs you to sign in again to allow uploads." Repeat Step 1.2. |

## Posting

This first version covers the sign-in. When the editor asks to post something now, say Buffer is connected (once Step 1 is done) and that posting itself is not ready in this version yet; do not create posts with Buffer's tools by hand.
