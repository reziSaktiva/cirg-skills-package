# Cook It Real Good – admin skills (`cirg`)

One npm package with the skills and the CLI for the CIRG editorial team. Decisions: `docs/adr/`. Vocabulary: `CONTEXT.md`.

## Install and start using the skills

For editors. About 15 minutes the first time. You need a Mac or Windows computer and an AI agent: Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot, Windsurf or OpenCode. Five skills are installed: keyword research, recipe draft, image edit, video edit and setup.

### Easiest: let your AI agent install everything

1. Make an empty folder called `cirg-work` and open it in your AI agent (Claude Code, Cursor, Codex, Gemini CLI, Copilot, Windsurf, OpenCode or similar).
2. Paste this prompt into the agent and send it:

```text
Set up the Cook It Real Good skills package in this folder. I am a content editor, not a developer: use plain English and one step at a time.

1. Check that Node 20 or newer and Git are installed (run `node --version` and `git --version`). If one is missing, tell me exactly what to install (Mac: nodejs.org and `brew install git`; Windows: nodejs.org and `winget install Git.Git`), wait until I say it is done, and check again. Do not install system software without asking me.
2. Run: npx -y git+https://github.com/reziSaktiva/cirg-skills-package.git init --agent <the agent you are, one of: claude, cursor, codex (use "agents"), gemini, copilot, windsurf, opencode>
3. Read AGENTS.md in this folder and follow it from now on.
4. Run `npm run cirg:doctor` and tell me in plain words which skills are ready and which are not.
5. Use the cirg-setup skill to connect my accounts. NEVER ask me to paste a password, token or key in this chat, and NEVER read or open the .env file. Secrets are typed only into the browser form that `npm run cirg:auth` opens on my computer.
6. When it is done, run `npm run cirg:doctor` again, summarize whether the project is ready to use, and show me what I can ask for next.
```

3. Answer the agent's questions. Click the options it shows. When the browser form opens, type your passwords there, never in the chat.

You end with a **READY / NOT READY** summary per skill. You can run `npm run cirg:doctor` in the folder at any time to see it again.

### Or do it by hand

#### 1. Install the tools (once)

Open **Terminal** (Mac) or **PowerShell** (Windows).

| Tool | Mac | Windows |
| --- | --- | --- |
| Node 20 or newer | download from nodejs.org | download from nodejs.org |
| Git | `brew install git` | `winget install Git.Git` |

Close and reopen the terminal. Check: `node --version` shows v20 or higher.

#### 2. Install the skills

```bash
mkdir cirg-work
cd cirg-work
npx -y git+https://github.com/reziSaktiva/cirg-skills-package.git init
```

It installs the skills and the tool into the folder (the first time takes about a minute).

A menu asks which AI agents you use (arrow keys and space to select, Enter to confirm). The skills go into the folder each agent reads: `.claude/skills`, `.cursor/skills`, `.gemini/skills`, `.github/skills` (Copilot), `.windsurf/skills`, `.opencode/skills` or the shared `.agents/skills` (Codex and others). Without a terminal menu (scripts), `init` uses the agent folders already in the folder, or `.claude` if there are none. To skip the menu, add `--agent`, for example `init --agent cursor` or `init --agent claude,cursor` (or `--agent all`).

`init` also writes `AGENTS.md` (the rules every agent reads: never read `.env`, secrets only in the form, run the doctor first) and a small file for the agents that need their own: `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.cursor/rules/cirg.mdc`, `.windsurf/rules/cirg.md`. If one of these files already exists, only a marked `cirg` block is added or refreshed; the rest of the file is kept.

### After you install: set up and check

1. Open the **cirg-work** folder in your agent.
2. Type **set me up** (any agent), or pick `cirg-setup` from the skills list or type `/cirg-setup` if your agent supports it.
3. The agent runs the doctor, then asks whether you want to connect all accounts in one form or one at a time. A browser form opens for each password: type secrets there, never in the chat. The agent never sees them.
4. When the doctor says **READY**, you can use the skills (see below). If it says **NOT READY**, it names the one thing to fix; fix it and run `npm run cirg:doctor` again.

You need:

- Your own WordPress username and an application password (wp-admin, Users, your profile, Application Passwords, name it "cirg", Add; shown once). The site address is fixed to `https://wp.cookitrealgood.com`, so there is no URL to type.
- A Notion connection with access to the keywords table, step by step in `guides/NOTION-SETUP.md`.
- The DataForSEO login and password from the team lead, through the password manager.

Without an agent: run `npm run cirg:auth` in the work folder (all accounts in one form), or copy `.env.example` to `.env` and fill it in. Then run `npm run cirg:doctor`.

### Use them

Ask Claude in the **cirg-work** folder:

- "do keyword research" (checks the keywords you marked AI Processing in Notion)
- "draft a post for this recipe" (then send the recipe document)
- "make the images for this folder of photos"
- "make the reel and story from this folder of raw videos" (a `side` and a `top` folder inside; silent videos for now)

### Updating

When the team lead announces a new version, run the command from step 2 again in the same folder. Your passwords stay.

### If something goes wrong

Run `npm run cirg:doctor` first. See `guides/TROUBLESHOOTING.md` (installed into your work folder) and `guides/NOTION-SETUP.md`. Start with `guides/START-HERE.md` for the full flow, recipe template, photo guide and publish checklist.

## Commands

| Command | Status |
| --- | --- |
| `cirg init [--agent claude\|agents\|all]` | done |
| `npm run cirg:auth [all\|notion\|dataforseo\|wp ...]`; flags go after `--`: `npm run cirg:auth -- --terminal` (also `--no-verify`, `--no-open`) | done (no name = every service not set yet; one form, one or bulk save, closes itself when done) |
| `cirg doctor [--offline] [--json]` | done (READY / NOT READY per skill, one fix per problem; never prints values) |
| `cirg check <skill> [--offline]` | done (used by the doctor) |
| `cirg references fetch` | done (articles, link index, tag list) |
| `cirg keywords plan` / `apply <file>` | done, not tried live (ADR 0009) |
| `cirg images plan <folder>` / `apply [plan] [--only=roles]` | done, tuned against the chocolate fudge cake examples; not yet tried with real source photos |
| `cirg video plan <folder>` / `frames [plan] [--rendered]` / `apply [plan] [--only=reel,story]` | v1 done and tested on generated clips and on two real runs of the Air Fryer Garlic Bread footage (1080p); 4K or HEVC encode speed and rotated phone clips are not checked yet. See `docs/video-handoff.md` |
| `cirg wp validate` / `create-draft <file>` | done, tried live with one draft (ADR 0010, 0004) |

## Develop

```bash
npm test
node bin/cirg.mjs --help
```

Layout: `bin/` entry, `src/` commands, `skills/` installed by `init`, `test/`. Runtime dependencies: `sharp` and `opentype.js` (ADR 0011) and `ffmpeg-static` (ADR 0014); Node 20+. The package bundles the brand fonts (ADR 0013).
Skills: cirg-keyword-research, cirg-recipe-draft, cirg-image-edit, cirg-video-edit, cirg-setup (onboarding).
`cirg-recipe-draft` rules are ported (template, block markup, output format); tried end to end once (stir-fry draft saved to WordPress); the Yoast focus keyphrase is not set automatically.

## Release

```bash
npm test
# the version is bumped for you when you open the release PR
```

Open a PR into `staging` and test. The version follows semantic versioning (`MAJOR.MINOR.PATCH`) and is picked from the branch types merged since `main`: `feat/` = minor (new feature), `fix/` = patch, a breaking change (`feat!/…` or `BREAKING CHANGE` in a PR title) = major, and anything else (`docs`, `chore`, `style`, `refactor`, `test`, `ci`) = no bump, so no tag and no GitHub Release. A `minor` or `major` label on the release PR can raise it. Merge `staging` into `main`: the "Tag release" GitHub Action creates tag `v<version>` and a GitHub Release with generated notes (skipped if the tag exists, so a merge with no feat or fix makes neither). A tag is only a version marker in git; the Release is the page on the repo's Releases tab. The install command has no version: editors always get `main`, and tags are for rollback (`...git#v<version> init`).

Admins get it through the private GitHub repo (no npm publish): add them under Settings → Collaborators.
