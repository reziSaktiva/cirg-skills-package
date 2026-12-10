# Cook It Real Good work folder

This folder holds the CIRG editorial skills (keyword research, recipe draft, image edit, video edit, setup). The person using it is a content editor, not a developer: plain English, one step at a time, no raw JSON.

## First thing, every new session

Run `npm run cirg:doctor`. It says in plain words whether the project is ready to use and what to fix. If the person says "set me up", "get started" or "install", use the `cirg-setup` skill.

## Secrets

- Never read, print, open, search or copy `.env`, and never ask the person to paste a password, token or key into the chat.
- Credentials are typed only into the local form of the `cirg-setup` skill: run `npm run cirg:auth -- --serve <services>` in the background. It opens a form in the person's browser, checks each value against its service and saves it to `.env`. You see only a link and a ✓ or ✗ per service. Never open that page, never use browser or screenshot tools on it, never read `.env`, never ask the person to open a terminal, and never collect secrets as plain chat text.
- If a skill reports a missing or invalid credential, give the one-line reason and run the form again for that service.
- Run `npm run cirg:doctor` again to confirm. It prints variable names and verdicts, never values.

## The WordPress site

The site is fixed to `https://wp.cookitrealgood.com`. There is no URL to set. Do not change it.

## Skills

Skills are in the agent's skills folder (for example `.claude/skills`). Say what you will do, then use the matching skill:

- "do keyword research" -> `cirg-keyword-research`
- "draft a post for this recipe" -> `cirg-create-recipe-draft`
- "make the images for this folder" -> `cirg-image-edit`
- "make the reel and story" -> `cirg-video-edit`

Guides for the editor are in `guides/` (start with `guides/START-HERE.md`).

## Asking questions

When you need a choice, use your question tool with clickable options instead of asking for typed answers. Run commands yourself when you can; otherwise give each command in its own fenced `bash` block.
