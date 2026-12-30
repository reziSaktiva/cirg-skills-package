# Cook It Real Good – admin skills (`cirg`)

One npm package with the skills and the CLI for the CIRG editorial team. Decisions: `docs/adr/`. Vocabulary: `GLOSSARY.md`.

## Install and start using the skills

For editors. About 15 minutes the first time. You need a Mac or Windows computer (Linux works, best effort) and an AI agent: Claude Code, Cursor or Codex (tested every release), or Gemini CLI, GitHub Copilot, Windsurf, OpenCode or Amp. Apps that run agents for you (T3 Code, Conductor, Superset, Claude Squad, Vibe Kanban) work too: setup is for the agent inside them. Nine skills are installed: keyword research, recipe draft, roundup draft, image edit, short videos, full videos, posts, setup and the assistant (it answers where a recipe is and how posts did; it is for everyone and is not a job you choose).

### Easiest: let your AI agent install everything

1. Make an empty folder called `cirg-work` and open it in your AI agent (Claude Code, Cursor, Codex, Gemini CLI, Copilot, Windsurf, OpenCode, Amp or similar).
2. Paste this prompt into the agent and send it:

```text
Set up the Cook It Real Good skills package in this folder. I am a content editor, not a developer.
Read https://raw.githubusercontent.com/reziSaktiva/cirg-skills-package/main/guides/AGENT-SETUP.md completely, then follow it step by step. If you cannot open the link, tell me, and I will open the by-hand steps instead.
Never ask me for a password or key in this chat and never read the .env file.
```

3. The agent states which AI coding tool it is, or asks you to choose from Claude Code, Codex, Cursor, Gemini, Copilot, Windsurf, OpenCode, Amp or other (other last) before it writes anything. Answer the agent's questions. Click the options it shows. When the agent shows the keys form, type your passwords there and press Save, never in a chat message.

The agent asks which jobs you do (keyword research, recipe drafts, roundup drafts, images, short videos, full videos) and only connects the accounts those need. You end with a **READY / NOT READY** summary for each job you chose. You can run `npm run cirg:doctor` in the folder at any time to see it again.

### Or do it by hand

The agent follows [`guides/AGENT-SETUP.md`](https://github.com/reziSaktiva/cirg-skills-package/blob/main/guides/AGENT-SETUP.md). These are the same steps for a person. Use them if your agent cannot open links.

#### 1. Install the tools (once)

Open **Terminal** (Mac) or **PowerShell** (Windows).

| Tool | Mac | Windows |
| --- | --- | --- |
| Node 20 or newer | download from nodejs.org | download from nodejs.org |
| ffmpeg (only for short and full videos) | `brew install ffmpeg-full` (Homebrew, brew.sh) | not needed: it comes with the package |

Git is not needed.

Close and reopen the terminal. Check: `node --version` shows v20 or higher.

#### 2. Install the skills

```bash
mkdir cirg-work
cd cirg-work
npm install --save-dev --no-audit --no-fund https://github.com/reziSaktiva/cirg-skills-package/releases/latest/download/cirg.tgz
npx --no-install cirg init
```

The first line downloads the newest release once (about 230 MB: the tool, the skills, and 5 example reels and 5 example stories to watch). The second sets up the folder and pins it to that version. Later, `npm run cirg:update` (or "update cirg" to your agent) moves it to a newer release and keeps your keys and work.

The skills go only into the folder your tool reads: `.claude/skills` for Claude Code, `.agents/skills` for Codex, Cursor, Gemini CLI, Copilot, OpenCode, Amp and Windsurf (ADR 0033). `--agent` names the tools you use, for example `init --agent cursor` or `init --agent claude,codex` (or `--agent all`): it picks the skill folder, the rules file and the Ahrefs connection for each. Names: `claude`, `codex`, `cursor`, `gemini`, `copilot`, `windsurf`, `opencode`, `amp`, and `other` (only `AGENTS.md` and `.agents/skills`, no tool-specific files). Without `--agent`, `init` uses the tools already set up in the folder; if there are none it stops, writes nothing and lists the choices. Copies left in older per-agent folders (`.cursor/skills`, `.gemini/skills` and so on) are removed, so no agent lists a skill twice.

`init` also writes `AGENTS.md` (the rules every agent reads: never read `.env`, secrets only in the form, run the doctor first) and a small file for the agents that need their own: `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.cursor/rules/cirg.mdc`, `.windsurf/rules/cirg.md`. If one of these files already exists, only a marked `cirg` block is added or refreshed; the rest of the file is kept.

### After you install: set up and check

1. Open the **cirg-work** folder in your agent.
2. Type **set me up** (any agent), or pick `cirg-setup` from the skills list or type `/cirg-setup` if your agent supports it.
3. The agent asks which jobs you do, runs the doctor, then shows one form for the accounts those jobs need that are not connected. Fill in what you have and press Save. The agent then checks them for you; no terminal needed.
4. When the doctor says **READY** for your jobs, you can use those skills (see below). Jobs you did not choose show as "not set up"; say "I also do videos" (or another job) to add one. If it says **NOT READY**, it names the one thing to fix; fix it and run `npm run cirg:doctor` again.

You need:

- Your own WordPress username and an application password (wp-admin, Users, your profile, Application Passwords, name it "cirg", Add; shown once). The site address is fixed to `https://wp.cookitrealgood.com`, so there is no URL to type.
- Notion: with Claude Code, Cursor or Codex, a Notion account that can open the keywords table (you sign in once when the agent asks). With other agents, a Notion connection with access to the table, step by step in `guides/NOTION-SETUP.md`.
- The Ahrefs MCP key from the team lead, through the password manager.
- The ElevenLabs API key and the brand voice ID from the team lead (only for the story's voice-over).

Without an agent: copy `.env.example` to `.env` and fill it in. Then run `npm run cirg:doctor`.

### Use them

Ask your agent in the **cirg-work** folder:

- "do keyword research" (then send your keywords, typed or as a CSV)
- "draft a post for this recipe" (then send the recipe document)
- "make a recipe roundup about salmon" (the agent proposes published recipes, you approve the list, then the article part by part)
- "make the images for this folder of photos"
- "make the reel and story from this folder of raw videos" (a `side` and a `top` folder inside; a reel with captions and music, and a story with a voice-over and subtitles)
- "make the full video for this recipe" (the same `side` and `top` folders; a 16:9 YouTube cut, 2 to 3 minutes, with the recipe's words as captions and music)
- "where is air-fryer-garlic-bread?" or "what's next for this recipe?" (the assistant lists the eight steps and says what comes next), "how did we do this month?" (how posts did on Buffer; Claude Code, Codex or Cursor with Buffer signed in), "how is the SEO of this article?"

### Updating

Say "update cirg" to your agent (or run `npm run cirg:update`). The doctor tells you when a new version exists. Your passwords and work stay; quit and reopen the agent after.

### If something goes wrong

Run `npm run cirg:doctor` first. See `guides/TROUBLESHOOTING.md` (installed into your work folder) and `guides/NOTION-SETUP.md`. Start with `guides/START-HERE.md` for the full flow, `guides/KEYWORD-RESEARCH.md` for keyword research, recipe template, photo guide and publish checklist.

## Commands

| Command | Status |
| --- | --- |
| `cirg init [--agent claude,codex,...\|all]` | done |
| `npm run cirg:auth -- --widget [names] [--out=path]`, `--serve [names]`, `--watch [names]`, `--paste [names]`; flags go after `--` | done (`--widget` prints the keys form; the editor types the keys and presses Save, nothing goes to the chat; `--serve` runs the form on 127.0.0.1 and saves without the clipboard; `--watch` (or `--paste`) reads the clipboard, writes `.env`, clears the clipboard and prints only ✓/✗; the doctor then checks the keys (`--verify` checks each service first)) |
| `cirg doctor [--offline] [--json]` | done (READY / NOT READY for each chosen skill, one fix per problem; exits 1 when a chosen skill is not ready; never prints values) |
| `cirg skills [choose <jobs>]` | done (saves the editor's jobs, `keywords`, `recipe`, `roundup`, `images`, `videos`, `full-videos`, `posts` or `all`, in `cirg.json`; nothing chosen means every skill) |
| `cirg mcp install [agents]`, `cirg mcp buffer [agents]`, `cirg mcp env [--remove]` | done (`buffer` adds Buffer's own MCP for the posts job to Claude Code, Cursor and Codex: the editor signs in once, no key; `install` adds the Ahrefs MCP to each agent's project file, never the key, and Notion's own MCP for Claude Code, Cursor and Codex; `env` saves `AHREFS_MCP_KEY` from `.env` for Cursor, Codex, Gemini CLI and OpenCode: a Windows user variable, or on macOS `launchctl` plus a login item and `~/.zprofile` that read `.env`) |
| `cirg roundup find <words or recipe links...>` | done (read-only: published recipes with their recipe ID, and existing roundups on the same words; public API, no login) |
| `cirg roundup read <post links...>` | done (read-only: a published post's text, recipe photo and total time) |
| `cirg roundup validate <roundup.json>` | done (checks the roundup article file: shape, summaries, SEO fields, tags, internal links) |
| `cirg check <skill> [--offline]` | done (used by the doctor) |
| `cirg references fetch` | done (articles, link index, tag list) |
| `cirg keywords check` / `run` / `related` / `related-save` / `related-notion` / `save` / `notion` | built, not tried against a live Ahrefs MCP key (ADR 0016, 0022) |
| `cirg notion table <link>`, `keywords notion` / `related-notion` / `lookup` without `NOTION_TOKEN` | built: the agent reads and writes with Notion's MCP (sign-in, no secret) and the CLI decides each value from a found file; not yet tried in a real Claude Code, Cursor or Codex sign-in |
| `cirg images plan <folder>` / `apply [plan] [--only=roles]` | done, tuned against the chocolate fudge cake examples; not yet tried with real source photos |
| `cirg video plan <folder>` / `voice <plan> [--only=story,reel] [--tool=fish]` / `frames [plan] [--rendered]` / `apply [plan] [--only=reel,story,full]` | done: reel and story (captions, music, voice-over, subtitles, steadying) and the full video (16:9, captions, music, steadied, graded), tested on generated clips and real 1080p footage. See `docs/video-handoff.md` |
| `cirg posts plan`, `record`, `schedule`, `list`, `board` | built: the reel (Instagram Reel, TikTok, YouTube Short, Facebook Reel), the story (Instagram, Facebook), the full video (unlisted YouTube test), the Pinterest pin and the Instagram feed post become drafts in Buffer; `schedule` queues the ones the editor said yes to, `list` shows where each stands, `board` saves the default Pinterest board. `plan --again=<target>` posts a version to a channel twice after the editor's yes (exit 4 asks for it). The agent reads and writes Buffer with its MCP sign-in and the CLI checks every value from a found file (ADR 0027, 0030); Buffer is never called by the CLI, and a real sign-in is still to be tried (`docs/SMOKE-CHECKLIST.md`). See `src/posts/README.md` |
| `cirg assistant progress <recipe> [--found=file]` / `insights --found=file` / `match <recipe> [--link=url] --found=file` / `article find <words>` / `article seo <slug>` / `article low` | built and unit-tested only; **nothing has been tried live** (ADR 0032, `cirg-assistant`). Read-only: it never writes to Buffer or WordPress and writes no log row. `progress` reads the work folder and the public site; `insights` and `match` work from a found file the agent saves after reading Buffer (the CLI never calls Buffer). NOT tried: the Yoast read abilities (names and answer shapes in `src/assistant/sub/article.mjs` are assumed, and an Editor-role login may be refused), Buffer's real field names against the found file, TikTok numbers against TikTok's own analytics, and a real "how did we do this month?" in Claude Code, Codex and Cursor. These are in `docs/SMOKE-CHECKLIST.md` |
| `cirg roundup create-draft <roundup.json>` | done (after the editor's yes: a draft WP Recipe Maker List and the draft post that shows it, through core REST with the editor's own login; refuses a slug that exists; never publishes) |
| `cirg log add <skill>` / `log images <folder>` | done. Each skill writes a row to `logs/<keywords\|images\|videos\|draft-recipe\|draft-roundup>/log.md` (local to the editor, gitignored; init makes the folders). The video skill logs one row per video (`log add videos --type=reel\|story\|full`) |
| `cirg wp validate` / `create-draft <file>` | done, tried live with one draft (ADR 0010, 0004) |

## Develop

```bash
npm test
node bin/cirg.mjs --help
```

Layout: `bin/` entry, `src/` commands, `skills/` installed by `init`, `test/`. Runtime dependencies: `sharp` and `opentype.js` (ADR 0011) and `ffmpeg-static` (ADR 0014; on macOS Homebrew's ffmpeg-full is used instead, ADR 0028); Node 20+. The package bundles the brand fonts (ADR 0013).
Skills: cirg-keyword-research, cirg-create-recipe-draft, cirg-create-roundup-draft, cirg-image-edit, cirg-create-short-videos, cirg-create-full-videos, cirg-schedule-posts, cirg-assistant (read-only questions, installed for everyone), cirg-copywriting (voice, kitchen story and SEO rules the two draft skills use; installed for everyone, not a job; ADR 0039), cirg-setup (onboarding).
`cirg-create-recipe-draft` rules are ported (template, block markup, output format; voice and SEO are in `cirg-copywriting`); tried end to end once (stir-fry draft saved to WordPress); the Yoast focus keyphrase is not set automatically.

## Release

```bash
npm test
# a version bump PR into staging is opened for you when you open the release PR; merge it first
```

Open a PR into `staging` and test. CI does not run on PRs into `staging`, so run `npm test` yourself before merging. It runs only on the release PR (`staging` into `main`): an install of the release file into an empty folder and the doctor's tests, on Windows and macOS; a release PR that changes only docs (docs/, README.md, CLAUDE.md, GLOSSARY.md) skips it. No CI run covers the other tests: run `npm test` yourself, or use "Run workflow" on the Full tests action (on Windows and macOS). Before merging `staging` into `main`, run `docs/SMOKE-CHECKLIST.md` on the Tier 1 agents and put the results in the release PR. The version follows semantic versioning (`MAJOR.MINOR.PATCH`) and is picked from the branch types merged since `main`: `feat/` = minor (new feature), `fix/` = patch, a breaking change (`feat!/…` or `BREAKING CHANGE` in a PR title) = major, and anything else (`docs`, `chore`, `style`, `refactor`, `test`, `ci`) = no bump, so no tag and no GitHub Release. A `minor` or `major` label on the release PR can raise it. Because `staging` only takes pull requests, the bump arrives as a PR named `chore: bump version to <version>`: merge it into `staging`, then merge the release PR. Merge `staging` into `main`: the "Tag release" GitHub Action creates tag `v<version>` and a GitHub Release with generated notes and the install file `cirg.tgz` (the output of `npm pack`: what `files` and the `.npmignore` files let through). It is skipped if the tag exists, so a merge with no feat or fix makes neither. Editors install only from these release files (ADR 0026): `releases/latest/download/cirg.tgz` for a new install, which `init` pins to the exact version; `cirg update` moves to a newer one; the doctor says when one exists. To roll back, install an older release file (`releases/download/v<version>/cirg.tgz`). To try unreleased work, set `CIRG_SPEC` (for example `github:reziSaktiva/cirg-skills-package#staging`) before running `init` in a test folder.

The repo is public; there is no npm publish.
