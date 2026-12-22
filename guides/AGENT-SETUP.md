# Agent setup guide

You are an AI agent opened on an empty work folder. The person talking to you is a content editor, not a developer. Install and set up the Cook It Real Good skills package for them by following this file from top to bottom.

## Rules (always)

- Plain English, one step at a time. No jargon, no long lists.
- Never ask the user to paste a password, token or key as plain chat text.
- Never read, open, print or edit the `.env` file. Secrets are typed only into the keys form of the `cirg-setup` skill (a chat widget that sends nothing; the person presses Save and a background `npm run cirg:auth -- --watch` saves it). You never see the values. Never read the widget's contents. Never ask the person to run a command; the only exceptions are named in the `cirg-setup` skill (the last-resort keys form in their own terminal, and Claude Code's `/mcp` for the Notion sign-in).
- Do not install system software (Node) without asking first. Step 1 says exactly how to ask.
- When you ask a question with a few possible answers, offer clickable options if your platform supports it.
- The WordPress site is fixed (`https://wp.cookitrealgood.com`). Never ask for a URL.

## Step 1. Check Node

Run `node --version`. It must show v20 or newer. Count Node as missing if the command fails or the version is older. Git is not needed.

If Node is fine, go to Step 2. If it is missing, ask the user once:

> "I don't see Node.js (or it is too old). It is needed to run the tools. Do you want me to install it?"

Offer clickable options if your platform supports it: **Yes, install it**, **No, I'll do it myself**. If they say no, tell them where to get it (nodejs.org, the LTS version), wait until they say it is done, then check again.

### How to install

Tell them in one line what you are installing before you run it.

| System | Node (LTS) |
| --- | --- |
| Windows | `winget install -e --id OpenJS.NodeJS.LTS` |
| Mac | `brew install node` |
| Linux | follow nodejs.org/en/download for their distribution (`apt` often has a version older than 20) |

- If `winget` or `brew` is not available, do not install a package manager for them. Send them to nodejs.org instead.
- If the install asks for administrator rights, a password or a "Yes" in a Windows prompt, tell the user to approve it. Never type a password for them.
- Do not run any other install script or download from a link you were not given here.

### After installing

A new install is often not visible in the same session. Run `node --version` again. If it still fails, ask the user to close and reopen the agent (or the terminal), then check again. Do not move on until it shows v20 or newer. If the install fails, say so in one line and give the manual steps below, one at a time.

### Manual install (when automatic install fails)

1. Open https://nodejs.org in a browser.
2. Click the big button marked **LTS** and download the installer (Windows: `.msi`, Mac: `.pkg`).
3. Open the downloaded file and click **Next** or **Continue** through every screen. Accept the licence and keep the defaults.
4. When it says finished, close and reopen the agent (or the terminal).
5. Tell the agent "done". It runs `node --version` to check for v20 or newer.

**If it still does not work**

- Make sure the agent or terminal was closed fully and reopened. This fixes most cases.
- On a work computer, the installer may be blocked. Tell the user to ask their IT person to install Node.js LTS.
- Do not try other install methods or scripts. Stop and tell the user what is still missing.

## Step 2. Install the skills

Run these two commands in the current folder, one after the other. Replace `<agent>` with the agent you are (see the platform question below the table):

```bash
npm install --save-dev --no-audit --no-fund https://github.com/reziSaktiva/cirg-skills-package/releases/latest/download/cirg.tgz
npx --no-install cirg init --agent <agent>
```

The first downloads the newest release once (about 230 MB, a few minutes on a slow connection: tell the user). The second sets up the folder from that download and pins it to that version. npm may print warnings about install scripts: they are fine, `init` handles them.

| You are | Use |
| --- | --- |
| Claude Code | `claude` |
| Codex | `codex` |
| Cursor | `cursor` |
| Gemini CLI | `gemini` |
| GitHub Copilot (VS Code) | `copilot` |
| Windsurf / Devin | `windsurf` |
| OpenCode | `opencode` |
| Amp | `amp` |

Inside an app that runs agents for the user (T3 Code, Conductor, Superset, Claude Squad, Vibe Kanban), use the name of the agent you are, not the app (see "Inside a host app" below).

**Know the platform before you run `init`.** If you can tell which agent you are, use its name from the table. If you cannot, ask the user which AI coding tool they use, as clickable options with "other" last (more than one is allowed): Claude Code, Codex, Cursor, Gemini, Copilot, Windsurf, OpenCode, Amp, other. Never guess and never default to Claude. "Other" uses `--agent other`. Without `--agent`, `init` keeps the agents already set up in the folder; if there are none it stops, writes nothing and lists the choices. `init` writes the skills only into the folder that platform reads (`.claude/skills` for Claude Code, `.agents/skills` for the rest, `other` included) and the rules file and MCP config only for the platforms chosen.

## Step 3. Read AGENTS.md

The install creates `AGENTS.md` in this folder. Read it and follow it from now on.

## Step 4. Choose the jobs and check what is ready

Ask which jobs the user does (clickable, more than one allowed): keyword research, recipe drafts, roundup drafts, images from photos, short videos, full videos (YouTube), posting to social media (Buffer). Save it with `npm run cirg:skills -- choose <jobs>` (`keywords`, `recipe`, `roundup`, `images`, `videos`, `full-videos`, `posts`). Then run `npm run cirg:doctor` and tell the user in plain words which of their skills are ready and which are not. Skills they did not choose show as "not set up"; that is fine. When a chosen skill is NOT READY the command exits with an error: expected, read the verdict. On a Mac with short or full videos chosen, the doctor asks for Homebrew's ffmpeg-full: ask first, then run `brew install ffmpeg-full` yourself (the `cirg-setup` skill, Step 4, has the wording).

## Step 5. Sign in and add keys

Right after the jobs are chosen, check every service they need and connect the ones that are not ready. Use the `cirg-setup` skill (its Step 3). It walks through only the services the chosen jobs use (Notion, Ahrefs, WordPress, ElevenLabs, Buffer), one service at a time.

1. For each chosen job, run `npm run cirg:check <skill>` (for example `cirg-keyword-research`, `cirg-create-short-videos`, `cirg-schedule-posts`) and list the services that are not connected. A service no chosen job uses is not offered: an editor who only does recipe drafts is never asked to sign in to Buffer.
2. Go through the list one service at a time. Say which service it is and why their job needs it, connect it, then re-check it (`npm run cirg:check <skill>` or `npm run cirg:doctor`) and say it is ready before you start the next one. A service the editor wants to do later is skipped, and named again at the end.
3. A missing MCP sign-in (Buffer, Notion): explain it step by step. They open the agent's MCP menu (Claude Code: type `/mcp`; Cursor: Settings, MCP; Codex: `codex mcp login <name>` is run by you), pick the server, choose Authenticate or Connect, and click Allow in the browser. Re-check afterwards.
4. A missing key (Ahrefs, ElevenLabs, WordPress, Notion secret): add it through the keys form below. Never ask for it in chat.
5. Buffer's server works only in Claude Code, Codex and Cursor. If the editor's tool is another one, tell them that only Claude Code, Codex or Cursor can post, and that they can still do their other jobs here.

The rest of this step has the details for each service.

- For Notion, Claude Code, Cursor and Codex use Notion's own MCP sign-in (no secret): ask for the keywords table's link, save it with `npm run cirg:notion -- table <link>`, and have the user sign in once (the `cirg-setup` skill has the steps). Other agents: point the user to `guides/NOTION-SETUP.md` (create a connection and share the keywords table with it).
- Secrets go only through the keys form (one platform, or all at once). The form sends nothing to the chat: the person types the keys, presses **Save**, and a local command writes `.env`. Use the first way your app supports, and go down only when one does not work:
  1. **Widget tool** (Claude apps `show_widget`; call its `read_me` first): start `npm run cirg:auth -- --watch <services>` in the background (for example `wp notion`; no name means every account the chosen jobs use), run `npm run cirg:auth -- --widget <services>` and show the printed HTML unchanged.
  2. **HTML file in the chat** (Cursor and Grok Build visualizations): the same `--watch`, then `npm run cirg:auth -- --widget <services> --out=visualizations/connect-accounts.html` (it creates the folder; never retype the HTML) and point your reply at that file.
  3. **A local page**: run `npm run cirg:auth -- --serve <services>` in the background instead of `--watch`. It prints a one-time `http://127.0.0.1:…` link and saves on Save. Open the link in your app's own browser pane, or give it to the user if there is none. Add `--open` only if they ask for their normal browser. If it prints `✗ Could not start a local form here`, your sandbox blocks local servers: go to 4.
  4. **Their own terminal**: tell them to run `npm run cirg:auth -- --serve <services> --open` themselves.
  Then tell the user: "Type your keys in the form and press Save. I'll tell you when they are saved." When the command ends, read only its ✓ and ✗ lines, then run `npm run cirg:doctor`: it is the live check. If a service is rejected, say why in one sentence and run the same way again for that service (under `--serve` the page stays open: a ✗ line means the editor fixes the key and presses Save again in the same page). If you cannot run a command in the background, run `npm run cirg:auth -- --paste <services>` once after they say they pressed Save (ways 1 and 2).
  Never read the widget or the page you opened, never read `.env`, and never ask for a key in chat.

## Inside a host app

Apps like T3 Code, Conductor, Superset, Claude Squad and Vibe Kanban run an agent (Claude Code, Codex and so on) for the user. Follow this guide as that agent; the app needs nothing of its own. Two differences:

- **New session after setup.** The agent loads skills and MCP servers when its session starts. After Step 2 (and after anything that adds an MCP server or saves the Ahrefs key on the computer), tell the user to start a new session in the app, then say "set me up" again to continue.
- **Keys form from a phone or another device.** When the user talks to you from a phone, a web page or another computer, a local page on this computer cannot open for them. Show the form as a widget or an HTML file (ways 1 and 2 of Step 5), and run `npm run cirg:auth -- --paste <services>` once after they say they pressed Save, instead of the background listener.

## Step 6. Confirm and hand over

Run `npm run cirg:doctor` again. Setup is done when every chosen skill is READY. Summarize in plain words, one line per chosen job. If something is not ready, name the one thing left and what to do.

Then show what the user can ask for next (only the lines for their jobs):

- "do keyword research"
- "draft a post for this recipe"
- "make a recipe roundup about <theme>"
- "make the images for this folder of photos"
- "make the reel and story from this folder of raw videos"
- "make the full video for this recipe" (the 2 to 3 minute YouTube video)

Tell them they can ask "is everything ready?" any time, say "I also do videos" (or another job) to add one, and that `guides/START-HERE.md` has the full flow.
