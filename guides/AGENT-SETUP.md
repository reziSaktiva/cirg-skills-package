# Agent setup guide

You are an AI agent opened on an empty work folder. The person talking to you is a content editor, not a developer. Install and set up the Cook It Real Good skills package for them by following this file from top to bottom.

## Rules (always)

- Plain English, one step at a time. No jargon, no long lists.
- Never ask the user to paste a password, token or key as plain chat text.
- Never read, open, print or edit the `.env` file. Secrets are typed only into the keys form of the `cirg-setup` skill (a chat widget that sends nothing; the person presses Save and a background `npm run cirg:auth -- --watch` saves it). You never see the values. Never read the widget's contents, and never ask the person to run a command.
- Do not install system software (Node, Git) without asking first. Step 1 says exactly how to ask.
- When you ask a question with a few possible answers, offer clickable options if your platform supports it.
- The WordPress site is fixed (`https://wp.cookitrealgood.com`). Never ask for a URL.

## Step 1. Check Node and Git

Run `node --version` and `git --version`.

- Node must be v20 or newer.
- Git can be any version.
- Count Node as missing if the command fails or the version is older than v20.

If both are fine, go to Step 2.

If one or both are missing, ask the user once, naming only what is missing:

> "I don't see Git on this computer. Do you want me to install it?"
> "I don't see Node.js (or it is too old). Do you want me to install it?"
> "I don't see Git or Node.js. Do you want me to install Git, Node, or both?"

Offer clickable options if your platform supports it: **Both**, **Git only**, **Node only**, **No, I'll do it myself**. Install only what they pick. Never install something they did not choose.

If they say no, tell them where to get it (Node: nodejs.org, LTS version. Git: git-scm.com), wait until they say it is done, then check again.

### How to install

Use the first command that works on the user's system. Tell them in one line what you are installing before you run it.

| System | Node (LTS) | Git |
| --- | --- | --- |
| Windows | `winget install -e --id OpenJS.NodeJS.LTS` | `winget install -e --id Git.Git` |
| Mac | `brew install node` | `brew install git` (or `xcode-select --install`) |
| Linux (apt) | `sudo apt-get install -y nodejs npm` (check it is v20 or newer) | `sudo apt-get install -y git` |

- If `winget` or `brew` is not available, do not install a package manager for them. Send them to nodejs.org or git-scm.com instead.
- If the install asks for administrator rights, a password or a "Yes" in a Windows prompt, tell the user to approve it. Never type a password for them.
- Do not run any other install script or download from a link you were not given here.

### After installing

A new install is often not visible in the same session. Run the version commands again.

- If they now work, go on.
- If they still fail, ask the user to close and reopen the agent (or the terminal), then check again. Do not move on until `node --version` shows v20 or newer and `git --version` works.
- If an install fails, say in plain words which one failed (Git, Node, or both) and the one-line reason. Then give the manual guide below for only what failed, one step at a time, and wait for the user to say it is done before the next. Check again after each.

### Manual install guide (when automatic install fails)

Give only the part that failed. Tell the user to keep the default options in every installer screen.

**Node.js (v20 or newer)**

1. Open https://nodejs.org in a browser.
2. Click the big button marked **LTS** and download the installer (Windows: `.msi`, Mac: `.pkg`).
3. Open the downloaded file and click **Next** or **Continue** through every screen. Accept the licence and keep the defaults.
4. When it says finished, close and reopen the agent (or the terminal).
5. Tell the agent "done". It runs `node --version` to check for v20 or newer.

On Linux, the user follows the "Install Node.js" page for their distribution at nodejs.org/en/download, then reopens the terminal.

**Git**

1. Open https://git-scm.com/downloads in a browser.
2. Pick the user's system: Windows, macOS or Linux.
   - Windows: click **Click here to download** for the 64-bit setup, run it, and keep clicking **Next** with the defaults until **Install**, then **Finish**.
   - Mac: open Terminal and type `xcode-select --install`, then click **Install** in the window that appears. Or follow the macOS link on the page.
   - Linux: follow the command shown for their distribution (for example `sudo apt-get install git`).
3. Close and reopen the agent (or the terminal).
4. Tell the agent "done". It runs `git --version` to check.

**If it still does not work**

- Make sure the agent or terminal was closed fully and reopened. This fixes most cases.
- On a work computer, the installer may be blocked. Tell the user to ask their IT person to install Node.js LTS and Git.
- Do not try other install methods or scripts. Stop and tell the user what is still missing.

## Step 2. Install the skills

Run this in the current folder. Replace `<agent>` with the agent you are:

```bash
npx -y git+https://github.com/reziSaktiva/cirg-skills-package.git init --agent <agent>
```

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

Inside an app that runs agents for the user (T3 Code, Conductor, Superset, Claude Squad, Vibe Kanban), use the name of the agent you are, not the app. Another agent, or not sure: use `claude`. The skills always go into `.agents/skills` and `.claude/skills`, which every supported agent reads; the name only picks the rules file and the Ahrefs connection.

If you are not sure which one you are, ask the user. The first run takes about a minute.

## Step 3. Read AGENTS.md

The install creates `AGENTS.md` in this folder. Read it and follow it from now on.

## Step 4. Choose the jobs and check what is ready

Ask which jobs the user does (clickable, more than one allowed): keyword research, recipe drafts, images from photos, short videos. Save it with `npm run cirg:skills -- choose <jobs>` (`keywords`, `recipe`, `images`, `videos`). Then run `npm run cirg:doctor` and tell the user in plain words which of their skills are ready and which are not. Skills they did not choose show as "not set up"; that is fine. When a chosen skill is NOT READY the command exits with an error: expected, read the verdict.

## Step 5. Connect the accounts

Use the `cirg-setup` skill. It walks through only the accounts the chosen jobs use (Notion, Ahrefs, WordPress, ElevenLabs), one at a time.

- For Notion, point the user to `guides/NOTION-SETUP.md` (create a connection and share the keywords table with it).
- Secrets go only through the keys form (one platform, or all at once). The form sends nothing to the chat: the person types the keys, presses **Save**, and a local command writes `.env`. Use the first way your app supports, and go down only when one does not work:
  1. **Widget tool** (Claude apps `show_widget`; call its `read_me` first): start `npm run cirg:auth -- --watch <services>` in the background (for example `wp notion`; no name means every account the chosen jobs use), run `npm run cirg:auth -- --widget <services>` and show the printed HTML unchanged.
  2. **HTML file in the chat** (Cursor and Grok Build visualizations): the same `--watch`, then `npm run cirg:auth -- --widget <services> --out=visualizations/connect-accounts.html` (it creates the folder; never retype the HTML) and point your reply at that file.
  3. **A local page**: run `npm run cirg:auth -- --serve <services>` in the background instead of `--watch`. It prints a one-time `http://127.0.0.1:…` link and saves on Save. Open the link in your app's own browser pane, or give it to the user if there is none. Add `--open` only if they ask for their normal browser. If it prints `✗ Could not start a local form here`, your sandbox blocks local servers: go to 4.
  4. **Their own terminal**: tell them to run `npm run cirg:auth -- --serve <services> --open` themselves.
  Then tell the user: "Type your keys in the form and press Save. I'll tell you when they are saved." When the command ends, read only its ✓ and ✗ lines, then run `npm run cirg:doctor`: it is the live check. If a service is rejected, say why in one sentence and run the same way again for that service (under `--serve` the page stays open: a ✗ line means the editor fixes the key and presses Save again in the same page). If you cannot run a command in the background, run `npm run cirg:auth -- --paste <services>` once after they say they pressed Save (ways 1 and 2).
  Never read the widget or the page you opened, never read `.env`, and never ask for a key in chat.

## Step 6. Confirm and hand over

Run `npm run cirg:doctor` again. Setup is done when every chosen skill is READY. Summarize in plain words, one line per chosen job. If something is not ready, name the one thing left and what to do.

Then show what the user can ask for next (only the lines for their jobs):

- "do keyword research"
- "draft a post for this recipe"
- "make the images for this folder of photos"
- "make the reel and story from this folder of raw videos"

Tell them they can ask "is everything ready?" any time, say "I also do videos" (or another job) to add one, and that `guides/START-HERE.md` has the full flow.
