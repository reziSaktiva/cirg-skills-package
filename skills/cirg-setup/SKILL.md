---
name: cirg-setup
description: Walk a Cook It Real Good teammate through first-time setup until the keyword research, recipe draft, image and video skills all work. Use when someone says "set me up", "get started", "install", or a cirg skill reports a missing credential, font or reference problem.
---

# CIRG Setup

The user is a content editor, not a developer: plain English, one step at a time, no raw JSON. Start with: "I'll check what's ready and guide you through the rest. It takes a few minutes." Whenever you ask them to choose, use your question tool (for example `AskUserQuestion`) with clickable options, so they click instead of typing an answer; ask in plain text only if you have no such tool. Run commands yourself with your shell tool instead of asking them to copy and paste; only when you cannot run commands, give each command in its own fenced block tagged `bash` (one command per block, no leading `$`, no output inside) so they can click Run or copy it. Say what they should see when it works. Never ask them to paste a secret into this chat, never read `.env`, and never render your own form for secrets. Secrets are typed only into the browser form that `npm run cirg:auth` opens.

## Step 1. Check everything

Run `npm run cirg:doctor` and keep the result (it prints names of problems only, never values). It gives one READY or NOT READY verdict per skill (keyword research, recipe draft, image edit, video edit) and one fix per problem.

If `npm` is not found, they need Node 20 or newer (download from nodejs.org) and Git (Mac: `brew install git`; Windows: `winget install Git.Git`); have them close and reopen the terminal afterwards.

If the command says `Missing script: "cirg:…"` or `cirg: not found`, the tool is not installed in this folder: have them run the install command from the README (step 2) again here (it installs the tool), then re-run Step 1.

If it says `READY: every skill can be used.`: skip to Step 4.

## Step 2. Credentials

Collect the accounts that are not connected or are rejected from the doctor output. If more than one service needs fixing, ask with clickable options (do not give any command first): "How do you want to connect your accounts?" Options: "All accounts in one form" and "One account at a time". If only one needs fixing, skip the question.

Before running anything, tell them what they need for the services in this run (a message you send first, because a command that waits for the form can block you from writing until it ends):

- **wp** (their own WordPress login): their WordPress username and an application password. To make it: wp-admin, Users, their profile, Application Passwords, name it "cirg", Add. It is shown once, so keep the page open until the form is filled. Never use a shared account: it becomes the post author.
- **notion**: they need a Notion connection (integration) with access to the keywords table. Point them to `guides/NOTION-SETUP.md` (about 5 minutes: create the connection, tick the capabilities, add it to the table with the table's "…" menu, Connections, copy the database ID). If the team lead gave them a secret, they still must add the connection to the table. Ask with clickable options whether they have the secret and database ID now ("I have them" / "Show me how" / "Later"). On "Show me how", walk them through the guide one step at a time.
- **dataforseo** (shared team account): the login and password come from the team lead through the password manager. They must not ask for them in chat or email. Ask with clickable options whether they have them now ("I have them" / "Later"). On "Later", skip that service, finish the other steps, and at the end say it is still not connected and give `npm run cirg:auth <service>` (in a `bash` block) to run when they have the values; do not claim everything works.

Then run the auth command yourself, without asking them to run it and without waiting for them to ask. It opens a browser form on their computer and finishes when they save it (it waits up to 10 minutes), so run it in the background and poll until it ends. They type the secrets in the form; you never see or ask for them. If it cannot start or no browser opens (for example a sandbox), give the same command in its own `bash` block for them to run in the Terminal panel.

- **All at once:** run `npm run cirg:auth`. One form lists every account that is not set yet; they fill what they have, press **Save all**, and the form closes itself.
- **One at a time:** run `npm run cirg:auth <service>` for each service, in this order: wp, then notion, then dataforseo.

When a command ends, re-run `npm run cirg:doctor` yourself (no need to ask them to say "done"). If a service is `invalid`, give the `reason` in one sentence (for example "Notion can't see the table: share it with the integration, … menu, Connections") and offer a clickable "Try again". If you gave them the command to run, ask them to click "Done" (clickable) when the form closes.

## Step 3. Fonts and references

- `fonts.missing` not empty (image skill): the install is incomplete. Say "Run the install command again in this folder; if it still fails, tell the team lead." Do not try to download fonts.
- `references.status` is `missing` or `stale`: run `npm run cirg:references fetch` yourself.

## Step 4. Confirm

Re-run `npm run cirg:doctor` once more and tell them the verdict per skill in plain words (ready or not, and why). The WordPress site is fixed (`https://wp.cookitrealgood.com`): never ask for a URL. When ready, give one example ask for each skill: "do keyword research", "draft a post for this recipe", "make the images for this folder of photos", "make the reel and story from this folder of raw videos", and say they can run `npm run cirg:doctor` any time. If something still fails, name the one thing left and what to do; do not list everything. Finish with: "Open `guides/START-HERE.md` for the full step-by-step, `guides/NOTION-SETUP.md` for Notion and `guides/TROUBLESHOOTING.md` if anything goes wrong."
