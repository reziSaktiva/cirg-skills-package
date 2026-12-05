# Cook It Real Good – admin skills (`cirg`)

One npm package with the skills and the CLI for the CIRG editorial team. Decisions: `docs/adr/`. Vocabulary: `CONTEXT.md`.

## Install and start using the skills

For editors. About 15 minutes the first time. You need a Mac or Windows computer and an AI agent: Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot, Windsurf or OpenCode. Four skills are installed: keyword research, recipe draft, image edit and setup.

### 1. Get access (once)

1. Send your GitHub username to the team lead. No account? Make a free one at github.com.
2. Open the invite email from GitHub (repository **cook-it-real-good-skill**) and click **Accept invitation**.

### 2. Install the tools (once)

Open **Terminal** (Mac) or **PowerShell** (Windows).

| Tool | Mac | Windows |
| --- | --- | --- |
| Node 20 or newer | download from nodejs.org | download from nodejs.org |
| Git | `brew install git` | `winget install Git.Git` |
| GitHub CLI | `brew install gh` | `winget install GitHub.cli` |

Close and reopen the terminal. Check: `node --version` shows v20 or higher.

### 3. Sign in to GitHub (once)

```bash
gh auth login
gh auth setup-git
```

Choose **GitHub.com**, **HTTPS**, **Login with a web browser**, and follow the steps. Check: `gh auth status` says "Logged in".

### 4. Install the skills

```bash
mkdir cirg-work
cd cirg-work
npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git init
```

It lists the four skills and installs the tool into the folder (the first time takes about a minute).

A menu asks which AI agents you use (arrow keys and space to select, Enter to confirm). The skills go into the folder each agent reads: `.claude/skills`, `.cursor/skills`, `.gemini/skills`, `.github/skills` (Copilot), `.windsurf/skills`, `.opencode/skills` or the shared `.agents/skills` (Codex and others). Without a terminal menu (scripts), `init` uses the agent folders already in the folder, or `.claude` if there are none. To skip the menu, add `--agent`, for example `init --agent cursor` or `init --agent claude,cursor` (or `--agent all`).

### 5. Let your agent finish the setup

Open the **cirg-work** folder in your agent and type **set me up**. Your agent checks each skill and walks you through what is missing. A browser form opens for each password: type secrets there, never in the chat. You need:

- Your own WordPress username and an application password (your agent explains where to make it).
- The Notion and DataForSEO details from the team lead, through the password manager.

Manual alternative: copy `.env.example` to `.env` and fill it in.

### 6. Use them

Ask Claude in the **cirg-work** folder:

- "do keyword research" (checks the keywords you marked AI Processing in Notion)
- "draft a post for this recipe" (then send the recipe document)
- "make the images for this folder of photos"

### Updating

When the team lead announces a new version, run the command from step 4 again in the same folder. Your passwords stay.

### If something goes wrong

| You see | Do this |
| --- | --- |
| `repository not found` or `authentication failed` | Accept the GitHub invite (step 1), then repeat step 3 |
| `command not found: npx` or `node` | Install Node (step 2), reopen the terminal |
| `command not found: git` | Install Git (step 2), reopen the terminal |
| `npx canceled` when a skill runs | Run the step 4 command again in this folder |
| A skill says Notion can't see the table | Ask the team lead to share the table with the integration |
| Anything else | Tell Claude "set me up" and paste nothing secret |

## Commands

| Command | Status |
| --- | --- |
| `cirg init [--agent claude\|agents\|all]` | done |
| `cirg auth <notion\|dataforseo\|wp> [--terminal] [--no-verify]` | done |
| `cirg check <skill> [--offline]` | done |
| `cirg references fetch` | done (articles, link index, tag list) |
| `cirg keywords plan` / `apply <file>` | done, not tried live (ADR 0009) |
| `cirg images plan <folder>` / `apply [plan] [--only=roles]` | done, tuned against the chocolate fudge cake examples; not yet tried with real source photos |
| `cirg wp validate` / `create-draft <file>` | done, tried live with one draft (ADR 0010, 0004) |

## Develop

```bash
npm test
node bin/cirg.mjs --help
```

Layout: `bin/` entry, `src/` commands, `skills/` installed by `init`, `test/`. Two runtime dependencies, `sharp` and `opentype.js` (ADR 0011); Node 20+. The package is private and bundles the brand fonts (ADR 0013).
Skills: cirg-keyword-research, cirg-recipe-draft, cirg-image-edit, cirg-setup (onboarding).
`cirg-recipe-draft` rules are ported (template, block markup, output format); tried end to end once (stir-fry draft saved to WordPress); the Yoast focus keyphrase is not set automatically.

## Release

```bash
npm test
# bump "version" in package.json (and package-lock.json)
```

Open a PR into `staging` and test. Merge `staging` into `main`: the "Tag release" GitHub Action creates and pushes tag `v<version>` automatically (skipped if the tag exists). The install command has no version: editors always get `main`, and tags are for rollback (`...git#v<version> init`).

Admins get it through the private GitHub repo (no npm publish): add them under Settings → Collaborators.
