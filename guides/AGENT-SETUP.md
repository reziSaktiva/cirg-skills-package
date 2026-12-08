# Agent setup guide

You are an AI agent opened on an empty work folder. The person talking to you is a content editor, not a developer. Install and set up the Cook It Real Good skills package for them by following this file from top to bottom.

## Rules (always)

- Plain English, one step at a time. No jargon, no long lists.
- Never ask the user to paste a password, token or key in this chat.
- Never read, open, print or edit the `.env` file. Secrets are typed only into the browser form that `npm run cirg:auth` opens on their computer.
- Do not install system software (Node, Git) without asking first.
- When you ask a question with a few possible answers, offer clickable options if your platform supports it.
- The WordPress site is fixed (`https://wp.cookitrealgood.com`). Never ask for a URL.

## Step 1. Check Node and Git

Run `node --version` and `git --version`.

- Node must be v20 or newer.
- If one is missing or too old, tell the user exactly what to install:
  - Node: download from nodejs.org.
  - Git: Mac `brew install git`, Windows `winget install Git.Git`.
- Wait until the user says it is done, then check again. They may need to close and reopen the agent.

## Step 2. Install the skills

Run this in the current folder. Replace `<agent>` with the agent you are:

```bash
npx -y git+https://github.com/reziSaktiva/cirg-skills-package.git init --agent <agent>
```

| You are | Use |
| --- | --- |
| Claude Code | `claude` |
| Cursor | `cursor` |
| Codex (and other agents that read `.agents`) | `agents` |
| Gemini CLI | `gemini` |
| GitHub Copilot | `copilot` |
| Windsurf | `windsurf` |
| OpenCode | `opencode` |

If you are not sure which one you are, ask the user. The first run takes about a minute.

## Step 3. Read AGENTS.md

The install creates `AGENTS.md` in this folder. Read it and follow it from now on.

## Step 4. Check what is ready

Run `npm run cirg:doctor`. Tell the user in plain words which skills are ready and which are not.

## Step 5. Connect the accounts

Use the `cirg-setup` skill. It walks through Notion, DataForSEO and WordPress one at a time.

- For Notion, point the user to `guides/NOTION-SETUP.md` (create a connection and share the keywords table with it).
- Secrets go only through the browser form from `npm run cirg:auth`. Tell the user a page opens in their browser and they type there. You never see the values.

## Step 6. Confirm and hand over

Run `npm run cirg:doctor` again. Summarize in plain words whether the project is ready to use, one line per skill. If something is not ready, name the one thing left and what to do.

Then show what the user can ask for next:

- "do keyword research"
- "draft a post for this recipe"
- "make the images for this folder of photos"
- "make the reel and story from this folder of raw videos"

Tell them they can run `npm run cirg:doctor` any time, and that `guides/START-HERE.md` has the full flow.
