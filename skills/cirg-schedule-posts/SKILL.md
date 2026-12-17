---
name: cirg-schedule-posts
description: Post a Cook It Real Good editor's finished reel, story, full video or images to Buffer as drafts, and schedule each one after the editor says yes. Use when an editor asks to post, schedule or share finished work on social media, or says "connect buffer" or "sign in to Buffer".
---

# CIRG Schedule Posts

The user is a content editor, not a developer: speak plain English, describe each problem in one sentence with what to do, and show JSON, tool names or command output only when asked. Posting goes through Buffer's own MCP server (`buffer`, added to the project by `cirg init`), which the editor signs in to once in their agent. There is no Buffer key and nothing secret to type.

Buffer is for drafts: create a draft for each output, and schedule one only after the editor has seen its text, channel and time and said "yes, schedule" for that post. A published post cannot be taken back, and one sign-in reaches every channel on the account, so leave Buffer's publish-now option (`shareNow`) and `delete_post` alone, and keep your agent's approval prompts for Buffer on.

## Files

| File | Use |
| --- | --- |
| `guides/BUFFER-SETUP.md` | For the team lead: the Team account, the five channels, posting schedules, inviting editors. Point to it when the account or a channel is missing. |
| `references/formats.md` | The `cirg posts` commands and flags, exit codes, the found file, the captions file and `buffer.json`. Open it before saving a found file or a captions file. |
| `references/instagram-reel.md` | The reel as an Instagram Reel: caption limit, what `cirg` prints, how to write the caption. |
| `references/scheduling.md` | `schedule`, `list` and `--again`: the queue, a named time, the record after, the warning before a post goes to a channel twice. Open it before scheduling. |
| `references/reel-and-story.md` | The reel on TikTok, YouTube Shorts and Facebook Reels, the story on Instagram and Facebook: the captions and titles to approve, the AI label, the cover frame. |
| `references/upload-copies.md` | A video over Buffer's 100 MB: the upload copy `cirg posts` makes, the note it prints, and what to say when even the copy is too big. |
| `references/images.md` | The Instagram feed post and the Pinterest pin: limits, the board choice, the live article, how to write the title and description. |
| `references/handover.md` | How a content skill offers posting after the editor approves its work: the readiness check, the question, the hand-over to this skill. Open it when you were handed over to, or to see what the editor was asked. |
| `references/full-video.md` | The full video as an unlisted YouTube test: the title and description to approve, and when Buffer cannot post it, the title and description to paste in YouTube Studio and the `record` that names the route. |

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

If the sign-in has not been confirmed in this conversation, do Step 1 first: reading the account is what confirms it. The flow is the same for every output; each network's own rules are in its file under `references/`. `cirg posts` prints a post for every network of the reel (Instagram Reel, TikTok, YouTube Short, Facebook Reel), the story (Instagram, Facebook), the full video, the Pinterest pin and the Instagram post, and you create posts in Buffer only from what it prints.

### Pick the versions

Done when you can name, in one sentence, the output and version you will post, and the editor has not corrected it.

1. Take the recipe's folder name from the editor's words or from `output/`. Run `npm run cirg:posts -- plan <recipe>` (add `--versions=reel:2` when the editor names a version). With no found file it exits 5 and prints the newest version of each output it can post, what to read from Buffer, and where to save it.
2. Tell the editor in plain words which version it will post ("the newest reel, version 3, from yesterday") and ask to correct it before going on. If the command says nothing is finished for that recipe, say so and offer the skill that makes it.

### Read Buffer

Done when the found file is saved. Read what the command named with Buffer's tools (`get_account`, `list_channels`) and save it to the found file it named, in the format in `references/formats.md`. Read only that. If a channel the output needs is missing, tell the editor the team lead connects it in Buffer (`guides/BUFFER-SETUP.md`) and stop for that network.

### Write and approve the captions

Done when the editor has said yes to every caption in chat and the captions file is saved.

1. Write each caption the way `references/<network>.md` says, from the recipe's draft (`projects/<recipe>/draft/draft.json`) and keyword, in the brand voice.
2. Show the editor each caption under its network's name, as plain text, and ask once: "Are these captions good to go?" ("Yes, use them" / "I want to change something"). Change what they ask and show it again.
3. Save the approved words, exactly as approved, in the captions file (`references/formats.md`). Never change a word after approval; ask again if a limit forces a change.
4. For the reel (TikTok, YouTube Short, Facebook Reel and the Instagram Reel) and the story (Instagram and Facebook stories), `references/reel-and-story.md` lists each network's words to show the editor, the AI-generated label (off unless they ask) and the cover frame. The stories have no caption.

### Run cirg posts

Done when the command exits 0 and prints a post for each network you asked for. Run `npm run cirg:posts -- plan <recipe> --found=<foundFile> --captions=<captionsFile>`.

- Exit 1 with "refused": say each reason in one plain sentence and fix it (shorten the caption and ask the editor again, ask for the missing channel). Run again. Create nothing in Buffer until the run exits 0.
- Exit 0: every post it prints is a draft with every value decided. Use its values exactly, with only the Buffer options it printed.
- A skipped post comes with a note: pass the note on to the editor.

### Images: Instagram post and Pinterest pin

The newest `instagram-post` image is posted to the Instagram feed and the newest `pinterest` image to Pinterest, with the steps above. Open `references/images.md` before writing their captions: a pin needs a title, a description, a board and a live article. Done when each pin is created, or the editor knows why it is waiting (no article yet) or what they must choose (the board).

### Upload and create the drafts

Done when every printed post exists in Buffer as a draft and you hold its post ID. Do this one post at a time, in the order printed.

1. Upload the file named in the post's `upload` (`upload_asset` with that file; the shell sends it with one `PUT`). The command has already made a smaller upload copy of a video over Buffer's 100 MB limit and printed it as the `upload`, or refused it (`references/upload-copies.md`); upload only the file it names.
2. Call `create_post` with the post's `createPost` object exactly as printed, and attach the uploaded file in `assets` the way `create_post` describes. It is already a draft (`saveToDraft: true`); leave out any publishing mode.
3. If Buffer rejects it, tell the editor in one sentence, make no second attempt with changed values, and say what was created and what was not.

### The full video

The full video goes to YouTube as an unlisted test, and when Buffer cannot carry it the editor uploads it in YouTube Studio. Before asking for its words, open `references/full-video.md`: it holds the unlisted test, the title and description to approve, and the Studio route with the `record` command that notes it.

### Record the posts

Done when each created post is recorded. Right after each `create_post` succeeds, run the `record` command printed with that post (fill in the post ID Buffer returned). A record that is missing lets the same version be posted twice.

### Schedule after "yes, schedule"

Done when every post the editor named is scheduled in Buffer and recorded, or the editor has declined. Posts stay drafts until the editor says "yes, schedule" for them by name; "post them" or "looks good" is not that yes. The commands, flags and the duplicate warning are in `references/scheduling.md`.

1. Ask which posts and when: Buffer's queue (the default) or a time they name. Ask nothing about "now": a post goes out only at a queued or named time.
2. Run `npm run cirg:posts -- schedule <recipe> --posts=<post IDs> [--at="<time>" --found=<foundFile>]` for only the posts they named (`npm run cirg:posts -- list <recipe>` gives the IDs). Exit 5: read the account as it says, save the found file, run again. A refusal or a past time: say why in one sentence and ask again.
3. Show, for each post, its channel, its text (read it with `get_post`, since the text in Buffer is what goes out) and its time exactly as `schedule` printed it, then ask once: "Ready to schedule these?" ("Yes, schedule" / "Not yet"). Only "Yes, schedule" goes on; for any other answer change nothing.
4. For each post, call `edit_post` with the printed `editPost` object exactly, and nothing else. Never add or use `shareNow`, `shareNext` or `delete_post`. If Buffer rejects it, tell the editor in one sentence and leave that post a draft.
5. Right after each success, run the post's printed `done` command (fill in the time Buffer shows for a queued post, if it shows one). A missing record means "what's scheduled?" is wrong.

When the editor asks what is scheduled for a recipe, run `npm run cirg:posts -- list <recipe>` and answer from it by channel and time; it reads the records, not Buffer.

If `plan` exits 4, a version would go again to a channel it already went to: tell the editor in one sentence what went there and when, and run `plan` again with `--again=<target>` only after their yes.

### What to tell the editor

Plain words, no JSON, IDs or tool names: which version you posted, which networks now have a draft ("The garlic bread reel is waiting as an Instagram Reel draft in Buffer, shown in the grid, with the caption you approved"), what was skipped or refused and why, and that nothing is live. Say "I saved a record" at most.
