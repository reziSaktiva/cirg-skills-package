# Cook It Real Good work folder

This folder holds the CIRG editorial skills (keyword research, recipe draft, roundup draft, image edit, video edit, setup). The person using it is a content editor, not a developer: plain English, one step at a time, no raw JSON.

## First thing, every new session

Run `npm run cirg:doctor`. It says in plain words whether the skills for the person's jobs are ready and what to fix (skills they did not choose show as "not set up"; a NOT READY verdict also exits with an error). If the person says "set me up", "get started" or "install", use the `cirg-setup` skill. If they say "update cirg" (or the doctor says an update is available and they want it), run `npm run cirg:update`; it keeps `.env` and their work, then they quit and reopen the agent.

## Secrets

- Never read, print, open, search or copy `.env`, and never ask the person to paste a password, token or key into the chat.
- Credentials are typed only into the keys form of the `cirg-setup` skill (a widget in the chat, an HTML file in the chat, or a local page from `npm run cirg:auth -- --serve <services>` opened in your app's own browser pane or given to the person as a link; the skill gives the order). The form sends nothing to the chat: for a widget or file, start `npm run cirg:auth -- --watch <services>` in the background, show the form, and when the person presses Save it saves the values to `.env` without calling any service and clears the clipboard, and then you run `npm run cirg:doctor` to check them (without a background shell, run `--paste` after they say they pressed Save). You see only a ✓ or ✗ per service. Never read the widget's contents or the page, never read `.env`, never open Chrome or another outside browser unasked, and never collect secrets as plain chat text.
- If a skill reports a missing or invalid credential, give the one-line reason and show the form again for that service.
- Run `npm run cirg:doctor` again to confirm. It prints variable names and verdicts, never values.

## The WordPress site

The site is fixed to `https://wp.cookitrealgood.com`. There is no URL to set. Do not change it.

## Skills

Skills are in the folder your tool reads: `.claude/skills` for Claude Code, `.agents/skills` for every other tool (one folder, not both). Say what you will do, then use the matching skill:

- "do keyword research" -> `cirg-keyword-research`
- "draft a post for this recipe" -> `cirg-create-recipe-draft`
- "make a recipe roundup about <theme>" -> `cirg-create-roundup-draft`
- "make the images for this folder" or "set the images in the article" -> `cirg-image-edit`
- "make the reel and story" -> `cirg-create-short-videos`
- "make the full video" or "the YouTube video" -> `cirg-create-full-videos`
- "post these to social media", "schedule the reel" or "connect buffer" -> `cirg-schedule-posts`

Guides for the editor are in `guides/` (start with `guides/START-HERE.md`).

## Show before approval

Never ask for approval of something the editor has not seen or heard in its finished form (a script, a voice-over, a video, a draft). Show it in the chat first; if you cannot show a file there, give a clickable path to it.

## Asking questions

When you need a choice, use your question tool with clickable options instead of asking for typed answers. Run commands yourself when you can; otherwise give each command in its own fenced `bash` block.
