---
name: cirg-setup
description: Walk a Cook It Real Good teammate through first-time setup until the keyword research, recipe draft, image and video skills all work. Use when someone says "set me up", "get started", "install", or a cirg skill reports a missing credential, font or reference problem.
---

# CIRG Setup

The user is a content editor, not a developer: plain English, one step at a time, no raw JSON. Start with: "I'll check what's ready and guide you through the rest. It takes a few minutes." Whenever you ask them to choose, use your question tool (for example `AskUserQuestion`) with clickable options, so they click instead of typing an answer; ask in plain text only if you have no such tool. You run every command yourself with your shell tool. Never ask them to run a command, open a terminal, paste into a terminal, or use `npm`. If you have no shell tool, stop and tell them setup is not available on this platform yet. Say what they should see when it works. Secrets are typed only into the keys form from `cirg auth --widget` (Step 2), never in free text and never into a form you draw yourself. Do not read `.env`.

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

Then connect them with the keys form. The editor types the keys and presses Save. A command you start beforehand sees the Save, writes `.env` and prints only ✓ or ✗ (it does not call the services; the doctor does that next), so you never see a value and the editor does nothing more.

1. Start the listener in the background with your shell tool: `npm run cirg:auth -- --watch <services>` (for example `wp notion`; no name means every service; name a service to redo a rejected one). It waits up to 10 minutes for the Save, saves once, and ends. You are told when it ends: read only its ✓ and ✗ lines. If your shell tool cannot run it in the background, skip it and use step 4.
2. Get the form: run `npm run cirg:auth -- --widget <services>`. It prints the form as HTML. Nothing in it is secret.
3. Show it. If your platform has a widget tool (in Claude apps `show_widget`, the `visualize` tool; call its `read_me` once first), pass that HTML to it unchanged. Do not edit its script, do not add a way to send values anywhere, and use no tool that reads a widget's contents (for example `read_widget_context`). If your app shows HTML saved as a file in the chat instead (Cursor and Grok Build: a visualization file referenced from your reply), write the form with `npm run cirg:auth -- --widget <services> --out=visualizations/connect-accounts.html` (it creates the folder; never retype the HTML), and point your reply at that file the way your app requires. If you have neither, run `npm run cirg:auth -- --widget <services> --file`; it prints a page address and opens nothing. Open it in your app's own browser pane if it has one (the Claude desktop Code tab, Codex, Cursor, VS Code, Windsurf, Antigravity, OpenCode). If the pane cannot open a `file://` address or the app has none, give the user the address to open themselves; add `--open` only if they ask for their normal browser. Never open Chrome or another outside browser on your own. On that page use no tool that reads, types or clicks. Tell them: "Type your keys in the form and press Save. I'll tell you when they are saved."
4. If you could not run the listener in the background: when they say they pressed Save, run `npm run cirg:auth -- --paste <services>` once and read only its ✓ and ✗ lines. If Save does not work in the widget, the form shows the text selected: they press Ctrl+C (Cmd+C on a Mac), then "I copied it", and you run `--paste`.
5. Never ask the editor to type or paste a secret into this chat, never read `.env`, and never repeat or look at what they typed. If the chat form does not appear, use the page of step 3; do not fall back to asking for a key in chat. The listener only reacts to the form's own marker text and clears the clipboard, so other copied text is never touched.

When the command ends, run `npm run cirg:doctor` yourself: it is the live check of the keys that were just saved. A service that is still `invalid` or `missing`: give the reason in one sentence (for example "Notion can't see the table: share it with the integration, … menu, Connections") and offer a clickable "Try again", then start a new listener (it handles one Save) and show the form again for just that service.

If you have no way to run commands at all, setup cannot be done on this platform yet: say so and point them to `guides/START-HERE.md`. Never fall back to asking for a secret in chat.

## Step 3. Fonts and references

- `fonts.missing` not empty (image skill): the install is incomplete. Say "Run the install command again in this folder; if it still fails, tell the team lead." Do not try to download fonts.
- `references.status` is `missing` or `stale`: run `npm run cirg:references fetch` yourself.

## Step 4. Confirm

Re-run `npm run cirg:doctor` once more and tell them the verdict per skill in plain words (ready or not, and why). The WordPress site is fixed (`https://wp.cookitrealgood.com`): never ask for a URL. When ready, give one example ask for each skill: "do keyword research", "draft a post for this recipe", "make the images for this folder of photos", "make the reel and story from this folder of raw videos", and say they can ask "is everything ready?" any time. If something still fails, name the one thing left and what to do; do not list everything. Finish with: "Open `guides/START-HERE.md` for the full step-by-step, `guides/NOTION-SETUP.md` for Notion and `guides/TROUBLESHOOTING.md` if anything goes wrong."
