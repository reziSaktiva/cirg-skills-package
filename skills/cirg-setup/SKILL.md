---
name: cirg-setup
description: Walk a Cook It Real Good teammate through first-time setup until the keyword research, recipe draft and image skills all work. Use when someone says "set me up", "get started", "install", or a cirg skill reports a missing credential, font or reference problem.
---

# CIRG Setup

The user is a content editor, not a developer: plain English, one step at a time, no raw JSON. Start with: "I'll check what's ready and guide you through the rest. It takes a few minutes." Put every command they must run in its own fenced block tagged `bash`, one command per block, no leading `$` and no output inside, so the chat shows a Run button they can click (or copy). Say what they should see when it works. Never ask them to paste a secret into this chat and never read `.env`. Secrets are typed only into the browser form that `npm run cirg:auth` opens.

## Step 1. Check everything

Run these three and keep the results (names of problems only):

- `npm run cirg:check cirg-keyword-research`
- `npm run cirg:check cirg-recipe-draft`
- `npm run cirg:check cirg-image-edit`

If `npm` is not found, they need Node 20 or newer (download from nodejs.org) and Git (Mac: `brew install git`; Windows: `winget install Git.Git`); have them close and reopen the terminal afterwards.

If the command says `Missing script: "cirg:…"` or `cirg: not found`, the tool is not installed in this folder: have them run the install command from the README (step 2) again here (it installs the tool), then re-run Step 1.

If all three report `ok: true` and nothing under `references.fix`: skip to Step 4.

## Step 2. Credentials

Combine `missing` and `invalid` from all three results. If more than one service needs fixing, first ask: "Do you want to connect all accounts in one form, or one account at a time?" Wait for the answer before giving any command.

- **All at once:** give this in its own `bash` block: `npm run cirg:auth`. One form lists every account that is not set yet; they fill what they have, press **Save all**, and the form closes itself. Still explain where to find the WordPress application password (below) and that Notion and DataForSEO come from the team lead.
- **One at a time:** fix each service once, in this order, with `npm run cirg:auth <service>`:

1. **wp** (their own WordPress login). Give them the `fix` command from the output in its own `bash` block (for example `npm run cirg:auth wp`) so they can click Run or paste it in the Terminal panel, which is already in the work folder. A browser form opens. They need their WordPress username and an application password: wp-admin, Users, their profile, Application Passwords, name it "cirg", Add. It is shown once, so keep the page open until the form is filled. Never use a shared account: it becomes the post author.
2. **notion** and **dataforseo** (shared team accounts). Say these two come from the team lead through the password manager, and they must not ask for them in chat or email. Once they have the values, same `fix` command (in its own `bash` block) and form.

After each one, ask them to say "done" and re-run the matching check. If a service is `invalid`, give the `reason` in one sentence (for example "Notion can't see the table: share it with the integration, … menu, Connections") and have them retry.

## Step 3. Fonts and references

- `fonts.missing` not empty (image skill): the install is incomplete. Say "Run the install command again in this folder; if it still fails, tell the team lead." Do not try to download fonts.
- `references.status` is `missing` or `stale`: run `npm run cirg:references fetch` yourself.

## Step 4. Confirm

Re-run the three checks once more. When all pass, tell them in two or three sentences what works now, with one example ask for each skill: "do keyword research", "draft a post for this recipe", "make the images for this folder of photos". If something still fails, name the one thing left and what to do; do not list everything. Finish with: "Open `guides/START-HERE.md` for the full step-by-step, and `guides/TROUBLESHOOTING.md` if anything goes wrong."
