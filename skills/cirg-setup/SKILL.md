---
name: cirg-setup
description: Walk a Cook It Real Good teammate through first-time setup until the keyword research, recipe draft, image and video skills all work. Use when someone says "set me up", "get started", "install", or a cirg skill reports a missing credential, font or reference problem.
---

# CIRG Setup

The user is a content editor, not a developer: plain English, one step at a time, no raw JSON. Start with: "I'll check what's ready and guide you through the rest. It takes a few minutes." Whenever you ask them to choose, use your question tool (for example `AskUserQuestion`) with clickable options, so they click instead of typing an answer; ask in plain text only if you have no such tool. You run every command yourself with your shell tool. Never ask them to run a command, open a terminal, paste into a terminal, or use `npm`. If you have no shell tool, stop and tell them setup is not available on this platform yet. Say what they should see when it works. Secrets are typed only into the local form of Step 2 (`cirg auth --serve`), never in free text and never into a form you draw yourself. Do not read `.env`. The only thing that opens outside this chat is that local form, in their browser.

## Step 1. Check everything

Run `npm run cirg:doctor` and keep the result (it prints names of problems only, never values). It gives one READY or NOT READY verdict per skill (keyword research, recipe draft, image edit, video edit) and one fix per problem.

If `npm` is not found, they need Node 20 or newer and Git. Install them yourself with your shell tool (Mac: `brew install node git`; Windows: `winget install OpenJS.NodeJS.LTS Git.Git`); only if that fails, point them to nodejs.org and git-scm.com, then ask them to reopen this app. Never ask them to use a terminal.

If the command says `Missing script: "cirg:…"` or `cirg: not found`, the tool is not installed in this folder: run the install command from the README (step 2) yourself in this folder (it installs the tool), then re-run Step 1.

If it says `READY: every skill can be used.`: skip to Step 4.

## Step 2. Credentials

Collect the accounts that are not connected or are rejected from the doctor output. They all go in one form; the editor fills the ones they have and leaves the others for later.

First tell them what they need for the services in this run:

- **wp** (their own WordPress login): their WordPress username and an application password. To make it: wp-admin, Users, their profile, Application Passwords, name it "cirg", Add. It is shown once, so keep the page open until the form is filled. Never use a shared account: it becomes the post author.
- **notion**: they need a Notion connection (integration) with access to the keywords table. Point them to `guides/NOTION-SETUP.md` (about 5 minutes: create the connection, tick the capabilities, add it to the table with the table's "…" menu, Connections, copy the database ID). If the team lead gave them a secret, they still must add the connection to the table. Ask with clickable options whether they have the secret and database ID now ("I have them" / "Show me how" / "Later"). On "Show me how", walk them through the guide one step at a time.
- **ahrefs** (shared team account): the API key comes from the team lead through the password manager. They must not ask for it in chat or email. Ask with clickable options whether they have it now ("I have it" / "Later"). On "Later", skip that service, finish the other steps, and at the end say it is still not connected and tell them to say "connect ahrefs" when they have the key; do not claim everything works.

Then open the form:

1. Start it in the background with your shell tool: `npm run cirg:auth -- --serve <services>` (for example `wp notion`; no name means every service that is not set yet; name a service to redo one that was rejected). Leave it running: it stops by itself when everything asked for is connected, when the editor presses Finish later, or after 10 minutes. It opens the editor's browser and prints one line with a link like `http://127.0.0.1:PORT/token`. The link works once, and the browser has already used it. Its output holds a link and a ✓ or ✗ per service, never a value. If your shell tool waits for a command to finish and cannot run it in the background, run it in the foreground anyway, tell them first "A form is opening in your browser. Fill it in and press Save; I'll continue when it closes", and if it times out or the browser did not open, say so and offer to try again; do not wait silently.
2. Tell them: "A form opened in your browser. Type your keys there and press Save. Then come back here and tell me you are done." Give them the link as text only if they say nothing opened: the link has already been used by the browser that opened, so stop that form (it ends after 10 minutes) and start a fresh one with step 1, then give the new link.
3. If your platform has a widget tool (in Claude apps `show_widget`, the `visualize` tool; call its `read_me` once first), you may also show `references/connect-widget.html` (next to this file). Replace the one `__SERVICES__` with a JSON array of `{label, connected, reason}` built from `npm run cirg:auth -- --describe <services>` and `npm run cirg:doctor` (a `reason` only for a rejected service), and the one `__LINK__` with `""` (the browser already opened the form; use the link as a JSON string only for a fresh form after it did not open). Set `connected` to false for a service that has a `reason`. The widget has no input fields and holds no secret; do not change its script. Without a widget tool, give the same status in plain words.
4. While the form is open: never open the link yourself, never use browser, screenshot or page-reading tools on it, never ask the editor to type or paste a secret into this chat, and never read `.env`. The form is the only place keys are typed.

When they say they are done (or the command ends), read its ✓ and ✗ lines and re-run `npm run cirg:doctor` yourself. A service that is still `invalid` or `missing`: give the `reason` in one sentence (for example "Notion can't see the table: share it with the integration, … menu, Connections") and offer a clickable "Try again", then run step 1 again for just that service.

If the command cannot start, or the link will not open: say what happened in one sentence and give them the link as text. If you have no way to run commands at all, setup cannot be done on this platform yet: say so and point them to `guides/START-HERE.md`. Never fall back to asking for a secret in chat.

## Step 3. Fonts and references

- `fonts.missing` not empty (image skill): the install is incomplete. Say "Run the install command again in this folder; if it still fails, tell the team lead." Do not try to download fonts.
- `references.status` is `missing` or `stale`: run `npm run cirg:references fetch` yourself.

## Step 4. Confirm

Re-run `npm run cirg:doctor` once more and tell them the verdict per skill in plain words (ready or not, and why). The WordPress site is fixed (`https://wp.cookitrealgood.com`): never ask for a URL. When ready, give one example ask for each skill: "do keyword research", "draft a post for this recipe", "make the images for this folder of photos", "make the reel and story from this folder of raw videos", and say they can ask "is everything ready?" any time. If something still fails, name the one thing left and what to do; do not list everything. Finish with: "Open `guides/START-HERE.md` for the full step-by-step, `guides/NOTION-SETUP.md` for Notion and `guides/TROUBLESHOOTING.md` if anything goes wrong."
