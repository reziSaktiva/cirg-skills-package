# Glossary: CIRG admin skills

Glossary for this workspace. Keep terms consistent across skills, CLI and docs.

- **Admin** (also **editor**): a Cook It Real Good content editor who runs skills in an AI agent from their work folder. Not a developer: the agent runs every command and asks before changing the system; the editor never types an install command.
- **Skill**: a folder `skills/<name>/SKILL.md` (prefix `cirg-`) installed into the work folder's `.agents/skills` and `.claude/skills` by `cirg init`. Plain procedure; contains no secrets and no house content.
- **`cirg` CLI**: the Node CLI in this package, installed into the work folder from a release file. Skills call it through `npm run cirg:<command>`. Owns the calls to WordPress, and to Notion when there is a Notion token, plus `cirg auth`. It never calls Ahrefs: the agent does, through the Ahrefs MCP, and the CLI reads the saved results (ADR 0022). With the Notion sign-in, the agent reads and writes Notion and the CLI decides every value (ADR 0027).
- **Release file**: `cirg.tgz`, attached to each GitHub Release. It is what editors install, pinned to one version; `cirg update` moves to a newer one (ADR 0026).
- **Agent**: the AI coding app the editor talks to, such as Claude Code, Codex or Cursor. **Tier 1** agents (Claude Code, Codex, Cursor) are smoke-tested every release; **Tier 2** agents (Gemini CLI, Copilot in VS Code, OpenCode, Windsurf, Amp) are supported from their docs (ADR 0024).
- **Host app**: an app that runs agents for the editor, such as T3 Code, Conductor or Claude Squad. It is not an agent: setup installs for the agent inside it.
- **Work folder**: the editor's (initially empty) folder where skills are installed and the agent is opened. One per editor; holds `.env`, `cirg.json` and their work.
- **Job**: one kind of work an editor does: keyword research, recipe drafts, images from photos, short videos. Each job is one skill.
- **Chosen skills**: the jobs an editor said they do, saved in `cirg.json`. Setup is done when every chosen skill is READY (ADR 0025).
- **`.env`**: per-editor credentials and IDs, in the work folder, gitignored. Written by `cirg auth --watch` (or `--paste`); the agent never reads it.
- **Link index**: internal-link list generated at runtime from the WordPress API (replaces `build-link-index.py`).
- **`footage/<recipe>/`**, **`projects/<recipe>/`**, **`output/<recipe>/`**: the editor's raw photos and clips (only read), the agent's working files (plans, keyword, draft JSON), and the finished work (ADR 0023). Keyword runs live in `projects/keyword-research/<stamp>/`; every keyword checked is listed in `output/keywords-research.md`. Notion is written only when the editor says yes.
- **`reference/`**: gitignored folder in the working folder, filled by the fetch-references step. Organised by type: `reference/articles/` (10 latest published posts as markdown) now; `reference/images/` later.
- **Source photo**: a photo the admin cooked and shot, input to image editing. One source photo can feed several outputs.
- **Output role**: one of eight named image outputs made from source photos: `pinterest` (1000x1500), `pinterest-hidden` (1080x1080, URL only), `story` (1080x1920, also used for reels), `instagram-post` (1080x1080, no text), `tiktok-cover` (1080x1920), `featured` (1024x683, no text), `ingredient` (1922x1281, labelled flat lay), `cover` (720x960, WordPress).
- **Photo type**: what a source photo shows, which decides its roles: close-up (pinterest, pinterest-hidden, story, instagram-post, cover), wide shot (tiktok-cover), side view (featured), flat lay (ingredient).
- **Recipe folder**: one recipe's folder name, its focus keyword in lowercase with hyphens, used under `footage/`, `projects/` and `output/` (ADR 0023). An image bulk run takes `footage/` with several recipe folders; a single recipe is a bulk run of one.
- **Crop plan**: the agent's per-output choice of crop area and text placement for a source photo, saved as JSON and applied exactly by `cirg images`.
- **Contact sheet**: one image per recipe showing all its outputs side by side, for review.
- **`output/<recipe>/images/`**: where outputs are written, one JPEG per output role, each change in a new `v-N/` folder.
- **Raw footage folder**: `footage/<recipe>/`, holding the editor's unedited clips in two subfolders, `side/` and `top/`. Clips run in cooking order by filename (or recording time). Not the same as a recipe folder (which holds photos).
- **Angle**: one of the two cameras, `side` or `top`. Both record the same moment, so a cut can switch angle without changing the moment.
- **Clip**: one raw video file inside an angle folder.
- **Cut plan**: the agent's per-video choice of which clip, start and end second, and angle, in order, saved as a reviewable file and applied exactly by `cirg video`. Dead moments (waiting, no hands in frame, repeated takes) are left out; long waits are cut to the timer's last seconds, never sped up.
- **Reel**: the long vertical video for Reels/TikTok, at most 100s: about 8s of hero, about 3.5s per step caption, then the ending. Music only, cut like the team's published reels (`references/reel-examples.md`). Made from the same raw footage as the story and the full video, with its own segments in the same cut plan.
- **Story**: the short vertical video for Instagram/Facebook stories, at most 30s, cut to its voice-over. Stricter cuts than the reel.
- **Full video**: the horizontal recipe video for YouTube, 2 to 3 minutes (up to about 3:30 for many steps), made from the same raw footage as the reel and story, cut to an approved **script**. In order: hero, preheat, ingredients and prep, steps, cook/wait, finish and plate, final hero. No separate ingredient line-up: each ingredient shows as it goes in. _Avoid_: YouTube video, long video, long-form.
- **Script**: the editor-approved map of a video, one row per section or recipe step: what we see (the shots wanted and their camera), seconds, and, when they apply, on-screen text, narration and sound. Written from the recipe before the footage is looked at; the cut plan turns it into shots.
- **`output/<recipe>/videos/<reel|story>/v-N/`**: where `reel.mp4` and `story.mp4` are written (H.264, 1080x1920, 30fps), one folder per version. The **full video** goes to `output/<recipe>/videos/full/v-N/full.mp4` (1920x1080, at the footage's 59.94fps).
- **Doctor**: `cirg doctor`, the one readiness check. Gives READY or NOT READY per skill, each problem with one fix. Never prints secret values.
- **`AGENTS.md`**: the instructions file every agent reads in the working folder (secrets rules, run the doctor first). Platforms that do not read it get a pointer file (`CLAUDE.md`, `GEMINI.md`, and so on) holding a marked `cirg` block.
- **Keys form**: the widget, saved HTML file or local page (`cirg auth --serve`, ADR 0021) where the editor types keys. It sends nothing to the chat: Save puts the keys on the clipboard and `cirg auth --watch` (or `--paste`) reads it, writes `.env` and clears it, or, on the local page, posts them to the `--serve` process, which writes `.env`; the doctor checks the keys next. The agent sees only ✓ or ✗.
- **Connection (Notion)**: the internal integration an editor creates in Notion and adds to the keywords table so the tool can read it. The fallback for agents without the Notion sign-in.
- **Notion sign-in**: the editor signs in to Notion's own MCP once in a Tier 1 agent; no secret, and it sees what their Notion account sees (ADR 0027).
- **Keywords table**: the Notion database of focus keywords (`NOTION_KEYWORDS_DB`), saved from its link.
