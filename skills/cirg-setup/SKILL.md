---
name: cirg-setup
description: Walk a Cook It Real Good teammate through first-time setup until the keyword research, recipe draft and image skills all work. Use when someone says "set me up", "get started", "install", or a cirg skill reports a missing credential, font or reference problem.
---

# CIRG Setup

The user is a content editor, not a developer: plain English, one step at a time, no raw JSON. Start with: "I'll check what's ready and guide you through the rest. It takes a few minutes." Put every command they must run in its own code block they can copy, and say what they should see when it works. Never ask them to paste a secret into this chat and never read `.env`. Secrets are typed only into the browser form that `cirg auth` opens.

## Step 1. Check everything

Run these three and keep the results (names of problems only):

- `npx --no-install cirg check cirg-keyword-research`
- `npx --no-install cirg check cirg-recipe-draft`
- `npx --no-install cirg check cirg-image-edit`

If `npx` itself fails with "repository not found", "authentication" or "permission denied": they have no GitHub access yet. Tell them to accept the invite email from GitHub for the cook-it-real-good-skill repo, then run `gh auth login` and `gh auth setup-git` in their terminal (steps in `references/github-access.md`), and say "done". Then run Step 1 again. If `npx` is not found, they need Node 20 or newer; give the steps in `references/github-access.md`.

If the command says "npx canceled" or "could not determine executable", the tool is not installed in this folder: have them run the install command from the README (step 4) again here (it installs the tool), then re-run Step 1.

If all three report `ok: true` and nothing under `references.fix`: skip to Step 4.

## Step 2. Credentials, one service at a time

Combine `missing` and `invalid` from all three results and fix each service once, in this order:

1. **wp** (their own WordPress login). Tell them to run the `fix` command from the output in their own terminal (the Terminal panel here works). A browser form opens. They need their WordPress username and an application password: wp-admin, Users, their profile, Application Passwords, name it "cirg", Add. It is shown once, so keep the page open until the form is filled. Never use a shared account: it becomes the post author.
2. **notion** and **dataforseo** (shared team accounts). Say these two come from the team lead through the password manager, and they must not ask for them in chat or email. Once they have the values, same `fix` command and form.

After each one, ask them to say "done" and re-run the matching check. If a service is `invalid`, give the `reason` in one sentence (for example "Notion can't see the table: share it with the integration, … menu, Connections") and have them retry.

## Step 3. Fonts and references

- `fonts.missing` not empty (image skill): the install is incomplete. Say "Run the install command again in this folder; if it still fails, tell the team lead." Do not try to download fonts.
- `references.status` is `missing` or `stale`: run `npx --no-install cirg references fetch` yourself.

## Step 4. Confirm

Re-run the three checks once more. When all pass, tell them in two or three sentences what works now, with one example ask for each skill: "do keyword research", "draft a post for this recipe", "make the images for this folder of photos". If something still fails, name the one thing left and what to do; do not list everything.
