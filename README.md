# Cook It Real Good – admin skills (`cirg`)

One npm package with the skills and the CLI for the CIRG editorial team. Decisions: `docs/adr/`. Vocabulary: `CONTEXT.md`.

## Install and start using the skills

For editors. About 15 minutes the first time. You need a Mac or Windows computer and an AI agent: Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot, Windsurf or OpenCode. Five skills are installed: keyword research, recipe draft, image edit, video edit and setup.

### 1. Install the tools (once)

Open **Terminal** (Mac) or **PowerShell** (Windows).

| Tool | Mac | Windows |
| --- | --- | --- |
| Node 20 or newer | download from nodejs.org | download from nodejs.org |
| Git | `brew install git` | `winget install Git.Git` |

Close and reopen the terminal. Check: `node --version` shows v20 or higher.

### 2. Install the skills

```bash
mkdir cirg-work
cd cirg-work
npx -y git+https://github.com/reziSaktiva/cirg-skills-package.git init
```

It lists the four skills and installs the tool into the folder (the first time takes about a minute).

A menu asks which AI agents you use (arrow keys and space to select, Enter to confirm). The skills go into the folder each agent reads: `.claude/skills`, `.cursor/skills`, `.gemini/skills`, `.github/skills` (Copilot), `.windsurf/skills`, `.opencode/skills` or the shared `.agents/skills` (Codex and others). Without a terminal menu (scripts), `init` uses the agent folders already in the folder, or `.claude` if there are none. To skip the menu, add `--agent`, for example `init --agent cursor` or `init --agent claude,cursor` (or `--agent all`).

### 3. Connect your accounts (optional, guided)

You can skip this step: each skill also tells you what is missing the first time you use it. To be walked through it now, open the **cirg-work** folder in your agent and run the **cirg-setup** skill:

- Type **set me up** (any agent), or pick `cirg-setup` from the skills list or type `/cirg-setup` if your agent supports it.
- The agent checks each skill and asks whether you want to connect all accounts in one form or one at a time. It then gives you a command to run (click **Run** if your agent shows it, or paste it in the terminal inside the work folder).
- A browser form opens for each password: type secrets there, never in the chat.

You need:

- Your own WordPress username and an application password (your agent explains where to make it).
- The Notion and DataForSEO details from the team lead, through the password manager.

Without an agent: run `npm run cirg:auth` in the work folder (all accounts in one form), or copy `.env.example` to `.env` and fill it in.

### 4. Use them

Ask Claude in the **cirg-work** folder:

- "do keyword research" (checks the keywords you marked AI Processing in Notion)
- "draft a post for this recipe" (then send the recipe document)
- "make the images for this folder of photos"
- "make the reel and story from this folder of raw videos" (a `side` and a `top` folder inside; silent videos for now)

### Updating

When the team lead announces a new version, run the command from step 2 again in the same folder. Your passwords stay.

### If something goes wrong

See `guides/TROUBLESHOOTING.md` (installed into your work folder). Start with `guides/START-HERE.md` for the full flow, recipe template, photo guide and publish checklist.

## Commands

| Command | Status |
| --- | --- |
| `cirg init [--agent claude\|agents\|all]` | done |
| `npm run cirg:auth [all\|notion\|dataforseo\|wp ...]`; flags go after `--`: `npm run cirg:auth -- --terminal` (also `--no-verify`, `--no-open`) | done (no name = every service not set yet; one form, one or bulk save, closes itself when done) |
| `cirg check <skill> [--offline]` | done |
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
