---
name: cirg-setup
description: Walk a Cook It Real Good teammate through first-time setup until the keyword research, recipe draft, image and video skills all work. Use when someone says "set me up", "get started", "install", or a cirg skill reports a missing credential, font or reference problem.
---

# CIRG Setup

The user is a content editor, not a developer: plain English, one step at a time, no raw JSON. Start with: "I'll check what's ready and guide you through the rest. It takes a few minutes." Whenever you ask them to choose, use your question tool (for example `AskUserQuestion`) with clickable options, so they click instead of typing an answer; ask in plain text only if you have no such tool. Run commands yourself with your shell tool instead of asking them to copy and paste; only when you cannot run commands, give each command in its own fenced block tagged `bash` (one command per block, no leading `$`, no output inside) so they can click Run or copy it. Say what they should see when it works. Never ask them to paste a secret into this chat and never read `.env`. Secrets are typed only into the credentials widget described in Step 2, which you draw from the template in this skill, never into your own form and never into a chat message. Do not leave their agent platform for any step: no browser page, no other app.

## Step 1. Check everything

Run `npm run cirg:doctor` and keep the result (it prints names of problems only, never values). It gives one READY or NOT READY verdict per skill (keyword research, recipe draft, image edit, video edit) and one fix per problem.

If `npm` is not found, they need Node 20 or newer (download from nodejs.org) and Git (Mac: `brew install git`; Windows: `winget install Git.Git`); have them close and reopen the terminal afterwards.

If the command says `Missing script: "cirg:…"` or `cirg: not found`, the tool is not installed in this folder: have them run the install command from the README (step 2) again here (it installs the tool), then re-run Step 1.

If it says `READY: every skill can be used.`: skip to Step 4.

## Step 2. Credentials

Collect the accounts that are not connected or are rejected from the doctor output. They all go in one widget; they fill the ones they have and leave the others for later.

First tell them what they need for the services in this run:

- **wp** (their own WordPress login): their WordPress username and an application password. To make it: wp-admin, Users, their profile, Application Passwords, name it "cirg", Add. It is shown once, so keep the page open until the form is filled. Never use a shared account: it becomes the post author.
- **notion**: they need a Notion connection (integration) with access to the keywords table. Point them to `guides/NOTION-SETUP.md` (about 5 minutes: create the connection, tick the capabilities, add it to the table with the table's "…" menu, Connections, copy the database ID). If the team lead gave them a secret, they still must add the connection to the table. Ask with clickable options whether they have the secret and database ID now ("I have them" / "Show me how" / "Later"). On "Show me how", walk them through the guide one step at a time.
- **ahrefs** (shared team account): the API key comes from the team lead through the password manager. They must not ask for it in chat or email. Ask with clickable options whether they have it now ("I have it" / "Later"). On "Later", skip that service, finish the other steps, and at the end say it is still not connected and tell them to say "connect ahrefs" when they have the key; do not claim everything works.

Then show the credentials widget:

1. Run `npm run cirg:auth -- --describe <services>` (for example `wp notion`; no name means every service). It prints JSON with each service's label, fields, help text and whether it is already connected. It never prints a value.
2. Read `references/credentials-widget.html` (next to this file). Replace the one `__SERVICES__` with the `services` array from step 1, keeping only the services that are not connected or were rejected. Show the result with your widget tool: in Claude apps it is `show_widget` (the `visualize` tool, often `mcp__visualize__show_widget`); call its `read_me` once first. Before you decide it is missing, search your tools for `show_widget` (with your tool-search tool if tools are deferred, and load it if found) and tell the editor in one line what you found. Do not change the script, and never add a call that sends what is typed anywhere.
3. Tell them: "Fill in what you have, press **Build command**, press **Copy command**, then paste it into the Terminal panel of this app, inside your work folder, and press Enter. Press **I ran it** when it finishes." Their values stay in the form and the clipboard; the command checks each one against its service before saving it to `.env`.
4. Never call `read_widget_context` on this widget, never read the Terminal panel after they paste (the pasted command is on screen), never run the pasted command yourself, and never ask them to type or paste a secret into chat.

When they say it ran (or press **I ran it**), re-run `npm run cirg:doctor` yourself. A service that is still `invalid` or `missing`: give the `reason` in one sentence (for example "Notion can't see the table: share it with the integration, … menu, Connections") and offer a clickable "Try again", then show the widget again for just that service.

The widget is the default way to connect accounts, so always try it first. Never offer the `--terminal` command before you have tried the widget, and never read the `cirg` source or `.env` to work out how sign-in works. Use the fallback below only after your search found no widget tool, or the widget would not show, or Copy was blocked. Then tell them: "I couldn't show the form here, so I'll use the terminal prompt instead."

Fallback (platforms with no widget tool, such as Codex): do not stop and do not say you cannot connect accounts. Tell them in plain words: "Open the terminal in this app, inside your work folder, and paste this. It asks for each value with the typing hidden and checks it. I never see what you type." Then give `npm run cirg:auth -- <services> --terminal` in its own fenced `bash` block, one block per run, and ask them to say "done" when it finishes; then re-run `npm run cirg:doctor` yourself. Only if the platform has no terminal at all, tell them to open a terminal outside the app in the work folder and run the same command. Never ask for a secret in chat. Never finish setup by listing the unconnected accounts as "can't be done from here".

## Step 3. Fonts and references

- `fonts.missing` not empty (image skill): the install is incomplete. Say "Run the install command again in this folder; if it still fails, tell the team lead." Do not try to download fonts.
- `references.status` is `missing` or `stale`: run `npm run cirg:references fetch` yourself.

## Step 4. Confirm

Re-run `npm run cirg:doctor` once more and tell them the verdict per skill in plain words (ready or not, and why). The WordPress site is fixed (`https://wp.cookitrealgood.com`): never ask for a URL. When ready, give one example ask for each skill: "do keyword research", "draft a post for this recipe", "make the images for this folder of photos", "make the reel and story from this folder of raw videos", and say they can run `npm run cirg:doctor` any time. If something still fails, name the one thing left and what to do; do not list everything. Finish with: "Open `guides/START-HERE.md` for the full step-by-step, `guides/NOTION-SETUP.md` for Notion and `guides/TROUBLESHOOTING.md` if anything goes wrong."
