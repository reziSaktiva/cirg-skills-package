# Context: CIRG admin skills

Glossary for this workspace. Keep terms consistent across skills, CLI and docs.

- **Admin**: a Cook It Real Good editor/admin who runs skills in Claude Code (or a similar agent) from a project folder. Comfortable with a terminal.
- **Skill**: a folder `skills/<name>/SKILL.md` (prefix `cirg-`) installed into the admin's folder by `npx <pkg> init`. Plain procedure; contains no secrets and no house content.
- **`cirg` CLI**: the Node CLI published to npm. Skills call it as `npx -y cirg@<pinned>`. Owns all calls to Notion and WordPress, plus `cirg auth`. It never calls Ahrefs: the agent does, through the Ahrefs MCP, and the CLI reads the saved results (ADR 0022).
- **Working folder**: the admin's (initially empty) folder where skills are installed and the agent is opened. Holds `.env`.
- **`.env`**: per-admin credentials and IDs, in the working folder, gitignored. Written by `cirg auth --watch` (or `--paste`); the agent never reads it.
- **Link index**: internal-link list generated at runtime from the WordPress API (replaces `build-link-index.py`).
- **`results/`**: gitignored folder in the working folder for reviewable output (keyword runs as `.json` + `.md` table, plus the cumulative `results/keywords/keyword-results.csv`). Notion is written only when the editor says yes.
- **`results/drafts/`**: gitignored folder in the working folder for recipe drafts (`<slug>.json`) before they are sent to WordPress.
- **`reference/`**: gitignored folder in the working folder, filled by the fetch-references step. Organised by type: `reference/articles/` (10 latest published posts as markdown) now; `reference/images/` later.
- **`assets/`**: future gitignored folder for thumbnail/video skills. Out of scope for now.
- **Source photo**: a photo the admin cooked and shot, input to image editing. One source photo can feed several outputs.
- **Output role**: one of eight named image outputs made from source photos: `pinterest` (1000x1500), `pinterest-hidden` (1080x1080, URL only), `story` (1080x1920, also used for reels), `instagram-post` (1080x1080, no text), `tiktok-cover` (1080x1920), `featured` (1024x683, no text), `ingredient` (1922x1281, labelled flat lay), `cover` (720x960, WordPress).
- **Photo type**: what a source photo shows, which decides its roles: close-up (pinterest, pinterest-hidden, story, instagram-post, cover), wide shot (tiktok-cover), side view (featured), flat lay (ingredient).
- **Recipe folder**: a folder of source photos named after one recipe. A bulk run takes a parent folder of recipe folders; a single-photo run is a bulk run of one.
- **Crop plan**: the agent's per-output choice of crop area and text placement for a source photo, saved as JSON and applied exactly by `cirg images`.
- **Contact sheet**: one image per recipe showing all its outputs side by side, for review.
- **`results/images/<recipe>/`**: where outputs are written, one JPEG per output role.
- **Raw footage folder**: a folder named after one recipe, holding the admin's unedited clips in two subfolders, `side/` and `top/`. Clips run in cooking order by filename (or recording time). Not the same as a recipe folder (which holds photos).
- **Angle**: one of the two cameras, `side` or `top`. Both record the same moment, so a cut can switch angle without changing the moment.
- **Clip**: one raw video file inside an angle folder.
- **Cut plan**: the agent's per-video choice of which clip, start and end second, and angle, in order, saved as a reviewable file and applied exactly by `cirg video`. Dead moments (waiting, no hands in frame, repeated takes) are left out; long waits are cut to the timer's last seconds, never sped up.
- **Reel**: the long vertical video for Reels/TikTok, at most 100s: about 8s of hero, about 3.5s per step caption, then the ending. Music only, cut like the team's published reels (`references/reel-examples.md`). Made from the same raw footage as the story, with a separate cut plan.
- **Story**: the short vertical video for Instagram/Facebook stories, at most 30s, cut to its voice-over. Stricter cuts than the reel.
- **`output/<recipe>/videos/<reel|story>/v-N/`**: where `reel.mp4` and `story.mp4` are written (H.264, 1080x1920, 30fps), one folder per version.
- **Doctor**: `cirg doctor`, the one readiness check. Gives READY or NOT READY per skill, each problem with one fix. Never prints secret values.
- **`AGENTS.md`**: the instructions file every agent reads in the working folder (secrets rules, run the doctor first). Platforms that do not read it get a pointer file (`CLAUDE.md`, `GEMINI.md`, and so on) holding a marked `cirg` block.
- **Keys form**: the widget, saved HTML file or local page (`cirg auth --serve`, ADR 0021) where the editor types keys. It sends nothing to the chat: Save puts the keys on the clipboard and `cirg auth --watch` (or `--paste`) reads it, writes `.env` and clears it, or, on the local page, posts them to the `--serve` process, which writes `.env`; the doctor checks the keys next. The agent sees only ✓ or ✗.
- **Connection (Notion)**: the internal integration an editor creates in Notion and adds to the keywords table so the tool can read it.
