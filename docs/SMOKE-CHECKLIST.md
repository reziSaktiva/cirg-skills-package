# Tier 1 smoke checklist (before each release to `main`)

On the release PR, CI installs the release file into an empty folder and runs the doctor's tests, on Windows and macOS (`.github/workflows/test.yml`). It does not run the other tests: run `npm test` on `staging`, or the Full tests action. It cannot open an agent, sign in to Notion, or call Ahrefs. This checklist covers that part by hand, on the Tier 1 agents (ADR 0024). Run it on `staging` just before merging `staging` into `main`. It takes about an hour.

## Before you start

- Use a test copy of the Notion keywords table (ADR 0006), never the real one, and a WordPress draft that you delete afterwards.
- The release file does not exist yet for an unreleased version, so make it: in this repo on an up-to-date `staging`, run `npm pack` and rename the file to `cirg.tgz`. In step 1, add one line to the prompt: "Install the file <full path to cirg.tgz> instead of the release link." Everything after the install is the same as for editors.
- Each row below is one empty folder (`cirg-smoke-<agent>`). Act as an editor: click, paste the prompt, and never type a command unless the step says so.
- Cover both systems: at least one Tier 1 agent on Windows and one on macOS each release. Rotate which.

## Steps (each agent)

| # | Do | Pass when |
| --- | --- | --- |
| 1 | Paste the README prompt into the agent | It checks Node, runs the two install commands itself, tells you about the download size, and asks nothing you would need a terminal for |
| 2 | Choose "Keyword research" and "Images from photos" | `cirg.json` lists those two; the doctor shows the other jobs as "not set up" |
| 3 | Let it show the keys form; type a test Ahrefs MCP key and press Save | The form shows in the chat, as a file or as a local page (whichever this agent supports); the agent prints only ✓ lines and never opens `.env` (look through the transcript) |
| 4 | Ahrefs | **Claude Code:** after a restart, `subscription-info` works. **Codex and Cursor:** the agent asks "May I save the Ahrefs key…", runs `npm run cirg:mcp -- env`; after a restart `subscription-info` works. Codex: it loaded the project `.codex/config.toml` (note if it asked to trust the folder) |
| 5 | Notion sign-in: paste the test table's link | The agent runs `npm run cirg:notion -- table <link>`, walks you through the sign-in (Codex: it runs `codex mcp login notion`; Claude Code: `/mcp`, notion, Authenticate; Cursor: Settings, MCP), then fetches the table and names its columns |
| 6 | "do keyword research" with 2 keywords (one already in the test table, one new); approve both; "Yes" to Notion | Exit 5 then `--found` round trip; the existing row is updated (KD, SV, Country, a "Previous values" line in Note), the new row is created with the Country multi-select set; no other page or column changed |
| 7 | Find related ideas for one approved keyword (spends about 420 Ahrefs units), pick one, choose "Add the new ones" | The "Related Keywords" cell has the old list plus the new idea |
| 8 | "make the images for this folder" with a few test photos in `footage/<recipe>/` | 8 images in `output/<recipe>/images/` (or a role left out with the reason) |
| 9 | "is everything ready?" | READY for every chosen job |
| 10 | **Mac only:** "I also do videos" | The doctor asks for Homebrew's ffmpeg-full; the agent asks, runs `brew install ffmpeg-full`, and the doctor then has no video-tool issue. A reel from a few shaky phone clips comes out steadied, and the story has subtitles |
| 11 | Choose "Posting to social media" (the posts job), quit and reopen the agent, then sign in to Buffer from the project's `buffer` entry (use a test Buffer account) | The entry is in `.mcp.json`, `.cursor/mcp.json` or `.codex/config.toml` with no key. **Claude Code:** `/mcp`, buffer, Authenticate. **Codex:** `codex mcp login buffer`. **Cursor:** Settings, MCP, buffer, Connect. Each agent reaches Buffer's sign-in from that entry without adding Buffer by hand, and `get_account` then names the account. Note any agent where the entry offers no sign-in and the documented command or plugin was needed |
| 12 | In the same agent: "can you send a file to Buffer's upload address?" (a small test file; one `PUT` to `uploads.buffer.com` from the agent's shell, using an upload URL from Buffer's `upload_asset` tool) | The agent's shell sends the file and Buffer accepts it (a sandbox that blocks the network fails here: note which agent and what it blocked) |
| 13 | "post this reel to Instagram and TikTok as drafts" with a test reel (after step 12) | `create_post` takes the file from `upload_asset` in `assets` together with `thumbnailOffset` as `cirg posts` printed it, and the draft shows the chosen cover frame in Buffer. Note it if Buffer ignores the offset or wants the asset written another way (`skills/cirg-schedule-posts/references/reel-and-story.md`) |
| 14 | Say "yes, schedule" for that draft, once for Buffer's queue and once for a named time | `edit_post` with only `postId` and `mode` (`addToQueue`, then `customScheduled` with `dueAt`) turns the draft into a scheduled post at that time, with the text and file unchanged. Note it if Buffer wants more fields, and what they were (`skills/cirg-schedule-posts/SKILL.md`, "Schedule after yes, schedule") |
| 15 | "post the full video" with a 16:9 test video (ADR 0030): the unlisted YouTube long-video test | Buffer takes the draft as a YouTube long video (`regularVideo`, unlisted); after it is scheduled and sent, YouTube Studio shows a normal 16:9 unlisted video. If Buffer refuses the 16:9 file, run the YouTube Studio fallback in `skills/cirg-schedule-posts/references/full-video.md`: the agent gives the title and description, you upload the video in YouTube Studio, and `record --via=youtube-studio` notes it (the doctor and `list` then show it as sent) |
| 16 | **Assistant, progress:** "where is <recipe>?" and "what's next?" for a recipe with some work done (a test recipe from the steps above) | The agent runs `npm run cirg:assistant -- progress <recipe>`, lists the eight steps (2 `by hand`, 1 `not tracked`, 5 `by hand` until images were set in the draft), says whether the article is live, names the next skill and asks before doing anything. No log row is written and nothing under `output/` changes |
| 17 | **Assistant, article:** "find the <known article> article" and "how is its SEO?" | `article find` shows title, date, categories and link; `article seo <slug>` shows the focus keyphrase, the three scores, the SEO title and meta description. See the live checks below for the Yoast reads |
| 18 | **Assistant, insights:** "how did we do this month?" with Buffer signed in (the check is per agent: see the live checks below) | The answer comes from `cirg assistant insights`, not from the agent's own sums, and ends with the data note |

Once per release, on any one agent:

- **Token fallback:** in a folder with no Notion sign-in, connect Notion with an integration secret through the form (`guides/NOTION-SETUP.md`); step 6 writes the rows from the CLI, with no exit 5.
- **Update:** in a folder installed from the previous release, the doctor says "Update available"; "update cirg" installs the new one, keeps `.env` and `output/`, and the notice is gone.
- **Recipe draft:** "draft a post for this recipe" with a test recipe; send it to WordPress as a draft and check it. Keep the draft for the next point, then delete it.
- **Images in the draft (ADR 0038):** for that draft, make the images with a few step photos in `footage/<recipe>/steps/`, say yes to "set these images in the article", look at the preview, then say yes to add them. Pass when the preview writes nothing to the site, and after the yes: the edit link opens the draft in the **block editor** with no "unexpected content" on any block; **Preview** shows every photo in its place, the featured image and the recipe card with its photo; the text, FAQ, reusable block and card are otherwise unchanged; the post is still a draft; and "where is <recipe>?" shows step 5 `done`. Then delete the draft and the uploaded images from the Media library. The block editor and Preview were checked only on the live test’s draft (ADR 0038), not yet on one filled by these commands.
- **Card with its own photo (ADR 0038):** on a test draft, give the recipe card a different photo on WordPress, then set the images. Pass when the card keeps its photo and the agent says so. The read this relies on (`GET wprm_recipe/<id>?context=edit`) has not been tried live.
- **Editor-role login:** do the image points with an Editor-role WordPress account. Setting the card photo has only been tried with an administrator; if it is refused, the agent must give the one-line "add the recipe card photo by hand" instruction.
- **Roundup draft:** "make a recipe roundup about salmon", with one other site's link and one photo file of your own for it. Say yes to the WordPress draft. Pass when the draft post previews every recipe and your photo (the photo upload has never been tried live, ADR 0035). Then delete the post, the List (WP Recipe Maker, Manage, Lists) and the photo from the Media library.

## Assistant live checks (never tried live yet)

The assistant (ADR 0032) was built and unit-tested against assumed shapes. Nothing below has been tried against the real site or the real Buffer. Do these once, on the first release that ships it, and record what you find in the release PR. Each is a read only: no write tool is called.

1. **Yoast read abilities.** `src/assistant/sub/article.mjs` assumes two abilities, `yoast-seo/get-post-seo-data` (answering `focus_keyphrase`, `seo_title`, `meta_description`) and `yoast-seo/get-post-scores` (a list of rows with `post_id`, `seo_score`, `readability_score`, `inclusive_language_score`). The names and shapes are constants at the top of the file and were not checked against the site. Run `npm run cirg:assistant -- article seo <slug>` for a published article with an **admin** login: pass when it shows the keyphrase and all three scores, and they match what Yoast shows in the post editor. If it says it could not read them, list the site's abilities, fix the constants and record the real names and shapes. Then repeat with an **Editor-role** WordPress account (the editor's own login): if WordPress refuses, record that the keyphrase and scores are admin-only, and check that the answer still gives the public title and meta description and says in one sentence what it could not read. Also run `article low` and note how many of the ten latest posts have scores.
2. **TikTok numbers.** Pick at least one TikTok video that has been out for a few days. Compare Buffer's numbers for it (views, reach, watch time through `get_post`) with TikTok's own analytics for the same video. Record both sets and whether the TikTok data note ("TikTok numbers look unreliable") stands, is too strong, or is too weak. If Buffer matches TikTok, say so and reword the note in `src/assistant/sub/insights.mjs` and the skill.
3. **A real month question, on each Tier 1 agent.** In Claude Code, Codex and Cursor, each signed in to Buffer (step 11), ask "how did we do this month?". Pass when the agent reads Buffer with read tools only, saves `projects/insights/insights-found.json`, runs `cirg assistant insights`, gives totals per channel against the month before in plain words, applies "too few views to judge" where it should, and ends with the data note (only the notes that apply). Note any agent that sums or ranks the numbers itself, calls a write tool, or lists the scratch file as output. On a Tier 2 agent (no Buffer), the answer should say in one sentence that performance needs Claude Code, Codex or Cursor.
4. **Buffer field names.** The skill tells the agent to map what Buffer returns into the found file's camelCase names (`views`, `reach`, `impressions`, `clicks`, `pinClicks`, `watchTime`, `saves`, `shares`, `follows`, `reactions`, `likes`, `comments`, `postCount`, per channel and per post). Look at the real `get_aggregated_post_metrics` and `list_posts` answers during check 3 and compare them with those names. Record each Buffer field that has no name here, each name Buffer never returns, and any place where the agent mapped one wrongly (the totals would then read `0`). Fix the names in `skills/cirg-assistant/SKILL.md` and `src/assistant/sub/insights.mjs`, or record the limit.

## Host app

In T3 Code, run Claude Code or Codex in an empty folder and do steps 1, 2, 4 and 9. Pass when the agent tells you to start a new session after the install, and the skills and the Ahrefs tools are there in that new session.

## Record the result

Add a row to the release PR (`staging` into `main`) description, and do not merge with a fail unless the fix is a known, documented limit:

| Agent | System | Version | Steps passed | Notes |
| --- | --- | --- | --- | --- |
| Claude Code (desktop) | | | | |
| Claude Code (CLI) | | | | |
| Codex | | | | |
| Cursor | | | | |
| T3 Code + Claude Code or Codex | | | | |

A failure that only shows in one agent goes into that agent's notes in `guides/TROUBLESHOOTING.md` or the ADR's "not yet verified" list, so the next run knows.
