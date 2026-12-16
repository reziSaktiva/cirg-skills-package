---
name: cirg-setup
description: Walk a Cook It Real Good teammate through first-time setup until the skills for the jobs they do (keyword research, recipe draft, images, videos) all work. Use when someone says "set me up", "get started", "install", "I also do videos", or a cirg skill reports a missing credential, font or reference problem.
---

# CIRG Setup

The user is a content editor, not a developer: plain English, one step at a time, no raw JSON. Start with: "I'll check what's ready and guide you through the rest. It takes a few minutes." Whenever you ask them to choose, use your question tool (for example `AskUserQuestion`) with clickable options, so they click instead of typing an answer; ask in plain text only if you have no such tool. You run every command yourself with your shell tool. Never ask them to run a command, open a terminal, paste into a terminal, or use `npm`. If you have no shell tool, stop and tell them setup is not available on this platform yet. Say what they should see when it works. Secrets are typed only into the keys form from `cirg auth --widget` (Step 2), never in free text and never into a form you draw yourself. Do not read `.env`.

## Step 1. Choose the jobs

Ask which jobs they do, as one multi-select question with clickable options: "Keyword research", "Recipe drafts", "Images from photos", "Short videos". Then save it yourself: `npm run cirg:skills -- choose <jobs>` with `keywords`, `recipe`, `images`, `videos` (for example `choose images,videos`). Only these skills must be ready, and the keys form asks only for the accounts they use: images need none, videos need ElevenLabs, keyword research needs Notion and Ahrefs, and recipe drafts can use WordPress and Notion. Skip the question if they already chose (`npm run cirg:skills` shows ✓ marks) and did not ask to add a job. When they ask to add or drop a job later ("I also do videos"), run `choose` again with the full new list.

## Step 2. Check everything

If your list of skills shows old Cook It Real Good skills from an earlier install, such as `cirg-recipe-draft` or names with a plugin prefix like `cirg-keyword-research:cirg-keyword-research`, tell them once: "You have an older copy of these skills installed in Claude. To avoid mix-ups, remove it in Claude's settings (Customize, Skills or Plugins)." Then carry on.

Run `npm run cirg:doctor` and keep the result (it prints names of problems only, never values). It gives one READY or NOT READY verdict per chosen skill and one fix per problem; skills they did not choose show as "not set up". When a chosen skill is NOT READY the command exits with an error and npm adds error lines: that is expected, read the verdict above them.

If `npm` is not found, they need Node 20 or newer (Git is not needed). Ask first, then install it yourself with your shell tool (Mac: `brew install node`; Windows: `winget install -e --id OpenJS.NodeJS.LTS`); only if that fails, point them to nodejs.org, then ask them to reopen this app. Never ask them to use a terminal.

If the command says `Missing script: "cirg:…"` or `cirg: not found`, the tool is not installed in this folder (or is too old to have that command). Run the two install commands from Step 2 of `guides/AGENT-SETUP.md` yourself in this folder (`npm install … cirg.tgz`, then `npx --no-install cirg init --agent <your agent name>`), then go back to Step 1.

If it starts with `READY`: skip to Step 5. If it ends with `Update available`, offer it with clickable options ("Update now" / "Later"); on "Update now", run `npm run cirg:update` yourself and tell them to quit and reopen the agent when it finishes.

## Step 3. Credentials

Collect the accounts that are not connected or are rejected from the doctor output (only chosen skills are listed, so only their accounts come up). They all go in one form; the editor fills the ones they have and leaves the others for later.

First tell them what they need for the services in this run:

- **wp** (their own WordPress login): their WordPress username and an application password. To make it: wp-admin, Users, their profile, Application Passwords, name it "cirg", Add. It is shown once, so keep the page open until the form is filled. Never use a shared account: it becomes the post author.
- **notion**: they need a Notion connection (integration) with access to the keywords table. Point them to `guides/NOTION-SETUP.md` (about 5 minutes: create the connection, tick the capabilities, add it to the table with the table's "…" menu, Connections, copy the database ID). If the team lead gave them a secret, they still must add the connection to the table. Ask with clickable options whether they have the secret and database ID now ("I have them" / "Show me how" / "Later"). On "Show me how", walk them through the guide one step at a time.
- **ahrefs** (shared team account): the MCP key (an Ahrefs MCP key, not an API key) comes from the team lead through the password manager. They must not ask for it in chat or email. Ask with clickable options whether they have it now ("I have it" / "Later"). On "Later", skip that service, finish the other steps, and at the end say it is still not connected and tell them to say "connect ahrefs" when they have the key. `cirg init` already added the Ahrefs MCP for the agents set up here (if the doctor says it is not added, run the `npm run cirg:mcp -- install <agents>` it names). After the key is saved: Claude Code reads it from `.env`, and VS Code (Copilot) asks for it itself on first use. Cursor, Codex, Gemini CLI and OpenCode cannot read `.env`, so they need it as an environment variable on the computer: ask with clickable options "May I save the Ahrefs key for your other AI apps on this computer?" ("Yes" / "Not now"), and on "Yes" run `npm run cirg:mcp -- env` yourself (it reads the key from `.env`, so you never see it, and prints only ✓ or ✗). Windsurf has no project file: point them to `guides/START-HERE.md` for its manual steps. Then tell them to quit and reopen the agent so it loads the Ahrefs MCP; after that, confirm the key by calling the Ahrefs `subscription-info` tool (free). Never print or ask for the key in chat, never have them type it in a terminal, and do not claim it works before that call succeeds.
- **elevenlabs** (shared team account, only for the short videos' story voice-over): the API key and the brand voice's ID come from the team lead. They must not ask for them in chat or email. Ask with clickable options whether they have them now ("I have them" / "Later"). On "Later", skip it: everything else works, and only the story's voice-over waits.

Then connect them with the keys form. The editor types the keys and presses Save. A command you start in the background sees the Save, writes `.env` and prints only ✓ or ✗ (it does not call the services; the doctor does that next), so you never see a value and the editor does nothing more. Use the first way below that your app supports, and go down only when one does not work:

1. **Widget tool in the chat** (Claude apps: `show_widget`, the `visualize` tool; call its `read_me` once first). Start `npm run cirg:auth -- --watch <services>` in the background (for example `wp notion`; no name means every service the chosen jobs use; name a service to redo a rejected one). Run `npm run cirg:auth -- --widget <services>`, which prints the form as HTML, and pass it to the widget tool unchanged. Do not edit its script, add a way to send values anywhere, or use a tool that reads a widget's contents (for example `read_widget_context`).
2. **HTML file shown in the chat** (Cursor and Grok Build: a visualization file your reply points at). Start the same `--watch` in the background, write the form with `npm run cirg:auth -- --widget <services> --out=visualizations/connect-accounts.html` (it creates the folder; never retype the HTML) and point your reply at that file the way your app requires.
3. **A local page** (apps with no widget or file rendering, and the fallback when 1 or 2 does not show). Run `npm run cirg:auth -- --serve <services>` in the background instead of `--watch`; it prints a one-time `http://127.0.0.1:…` link, saves on the form's Save and ends. Open the link in your app's own browser pane (the Claude desktop Code tab, Codex, Cursor, VS Code, Windsurf, Antigravity). If the app has no pane, or it cannot open the link, give the user the link to open themselves. Add `--open` only if they ask for their normal browser, and never open Chrome or another outside browser on your own. If it prints `✗ Could not start a local form here`, your sandbox blocks local servers: go to 4.
4. **Their own terminal.** Tell them to run `npm run cirg:auth -- --serve <services> --open` in a terminal of their own; it opens the form in their browser and saves on Save.

If you cannot run commands in the background, skip the listener: when they say they pressed Save, run `npm run cirg:auth -- --paste <services>` once (ways 1 and 2 only) and read only its ✓ and ✗ lines. If Save does not work in a widget, the form shows the text selected: they press Ctrl+C (Cmd+C on a Mac), then "I copied it", and you run `--paste`.

Tell them: "Type your keys in the form and press Save. I'll tell you when they are saved." Read only the ✓ and ✗ lines of the command (and, for `--serve`, the link). Under `--serve` a rejected key prints a ✗ line and the page stays open: tell the editor the reason and to fix it and press Save again in the same page; do not start a second one. Use no tool that reads, types or clicks on the form or its page. Never ask the editor to type or paste a secret into this chat, never read `.env`, and never repeat or look at what they typed. If no form appears, go down the list; do not fall back to asking for a key in chat. The clipboard listener only reacts to the form's own marker text and clears the clipboard, so other copied text is never touched.

When the command ends, run `npm run cirg:doctor` yourself: it is the live check of the keys that were just saved. A service that is still `invalid` or `missing`: give the reason in one sentence (for example "Notion can't see the table: share it with the integration, … menu, Connections") and offer a clickable "Try again", then start a new listener or local page (each handles one Save) and show the form again for just that service.

If you have no way to run commands at all, setup cannot be done on this platform yet: say so and point them to `guides/START-HERE.md`. Never fall back to asking for a secret in chat.

## Step 4. Fonts and references

- `fonts.missing` not empty (image skill): the install is incomplete. Say "Run the install command again in this folder; if it still fails, tell the team lead." Do not try to download fonts.
- `references.status` is `missing` or `stale`: run `npm run cirg:references fetch` yourself.

## Step 5. Confirm

Re-run `npm run cirg:doctor` once more and tell them the verdict for each job they chose in plain words (ready or not, and why). Setup is done when every chosen skill is READY; the others stay "not set up" and are not a problem. The WordPress site is fixed (`https://wp.cookitrealgood.com`): never ask for a URL. When ready, give one example ask for each chosen job: "do keyword research", "draft a post for this recipe", "make the images for this folder of photos", "make the reel and story from this folder of raw videos". Say they can ask "is everything ready?" any time, and "I also do videos" (or another job) to add one. If something still fails, name the one thing left and what to do; do not list everything. Finish with: "Open `guides/START-HERE.md` for the full step-by-step, `guides/NOTION-SETUP.md` for Notion and `guides/TROUBLESHOOTING.md` if anything goes wrong."
