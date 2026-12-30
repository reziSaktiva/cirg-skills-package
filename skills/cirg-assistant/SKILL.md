---
name: cirg-assistant
description: Answer a Cook It Real Good editor's questions about where a recipe is and what to do next, and how posts did on Buffer, in plain words, without changing anything. Use when an editor asks "where is <recipe>", "what's next for <recipe>", "what step is this recipe at", how far a recipe has got, how the team did this week or month, which posts did best, or how one post did; or to find an article on the site, read an article's SEO state, or list recent articles that score low.
---

# CIRG Assistant

The user is a content editor, not a developer: plain English, short answers, no raw JSON, command output or tool names unless asked. This skill is read-only. It is installed for every editor and is not a job they choose.

## Rules that never change

- It only reads. In Buffer, only these Buffer tools may be called: get_account, list_channels, get_channel, list_posts, get_post, get_aggregated_post_metrics, list_assets, list_ideas, list_idea_groups, list_tags, get_tag, list_post_templates, get_post_template. Any other Buffer tool is off limits, so never call a tool that creates, edits, deletes, updates or uploads, such as create_post, edit_post or delete_post.
- On WordPress, only these WordPress abilities may be called: yoast-seo/get-post-seo-data, yoast-seo/get-post-scores. Never create, change or delete anything on the site (no write ability, no setting, no SEO change).
- It never writes a log row, because a question is not work. It saves an answer only when the editor asks ("save this"), and then to `output/insights/<date>-<topic>.md`.
- A fix you spot is proposed in one sentence, never made. The skill that owns the work does it, after the editor says yes (for example `cirg-schedule-posts` for a post).
- Do not read `.env`.

## Where is the recipe, and what is next

The recipe workflow has eight steps. Each shows as `done`, `not started`, `by hand` or `not tracked`:

| # | Step | Shown as | Done by |
| --- | --- | --- | --- |
| 1 | Keyword research | `not tracked` (its status lives in Notion) | `cirg-keyword-research` |
| 2 | The final recipe, cooked and tested | `by hand` | the team, on purpose |
| 3 | The article draft | `done` or `not started` | `cirg-create-recipe-draft` |
| 4 | Edit the images | `done` or `not started` | `cirg-image-edit` |
| 5 | Put the images into the draft | `done` once `cirg-image-edit` has set images, otherwise `by hand` | `cirg-image-edit`, or by hand |
| 6 | Post the images | `done` or `not started` | `cirg-schedule-posts` |
| 7 | Short video, then post it | `done` or `not started` | `cirg-create-short-videos`, `cirg-schedule-posts` |
| 8 | Full video, then post it | `done` or `not started` | `cirg-create-full-videos`, `cirg-schedule-posts` |

A posting step is `done` only when every output of the step is scheduled or sent; a draft waiting in Buffer is not posted, and the step's detail says how many are posted (for example "1 of 2 posted") and which ones wait as a draft, so say that and offer `cirg-schedule-posts`.

Step 2 is done by hand on purpose: never say a skill is missing for it, and never guess step 1. Step 5 `by hand` blocks nothing, because the editor may have added the images on WordPress; say `cirg-image-edit` can add them. When step 5 is `done`, name any photo spots its detail lists as still empty.

1. Run `npm run cirg:assistant -- progress <recipe>`. The recipe is its folder name (the focus keyword, like `air-fryer-garlic-bread`). It reads the work folder (logs, `output/<recipe>/`, the post records, the draft files) and checks the site for the live article. It writes nothing.
2. Show the eight steps in a short list with each status, and say what the post records show was posted and where (so nothing is posted twice). Then give the next step, name the skill that does it, and ask whether to go ahead. The next step comes from the command; do not work it out yourself.
3. Say whether the article is live (the command's `article`). A Pinterest pin waits until it is.
4. To see what Buffer shows posted for the article's link, and only when Buffer is connected (see below): read the posts with your Buffer read tools (`list_posts`, with the article's link in the search if it offers one), save them as `{ "posts": [ { "id", "service", "status", "dueAt" or "sentAt", "text" } ] }` in `projects/insights/progress-found.json` (overwrite it each time), and run the command again with `--found=projects/insights/progress-found.json`. It lists the posts whose text holds the article's link. Never match posts by a similar title.

Another editor's local work is not visible here, only this folder and the two team-wide checks (the site, and Buffer).

## Find an article and read its SEO state

The agent never reads `.env`; `cirg` reads WordPress. The public site gives title, date, categories and link with no login. The editor's own saved login is used only for the Yoast reads (focus keyphrase and the three scores). Never call a WordPress write ability.

- Find by topic words: `npm run cirg:assistant -- article find <topic words>`. Show title, date, categories and link.
- One article's SEO: `npm run cirg:assistant -- article seo <slug>`. Show the focus keyphrase, the SEO, readability and inclusive-language scores, the SEO title and the meta description. If the answer says it could not read the keyphrase and scores (no login saved, or the account is not allowed), say so in one sentence, offer "connect wp" when no login is saved, and still give the public title and meta description. Never guess a score.
- Numbers that disagree: the same answer carries `numbers` (the post title against the meta description, the same quantity only, so "5 Ingredient Pasta" against "ready in 20 minutes" is not a disagreement). When they differ ("7" in the title, "8" in the description), say so and propose the fix in one sentence; `cirg-create-recipe-draft` or the editor makes it, after a yes. Say nothing about numbers when they agree or `checked` is false.
- Recent articles that score low: `npm run cirg:assistant -- article low`. It covers the most recently changed posts (Yoast scores only the ten latest). Say plainly when scores could not be read, and name any article the answer lists as `notRead`: it is neither low nor fine.

## How the posts did, from Buffer

Questions: how did we do this week or month, which posts did best, how did one post do. Needs Buffer (see below); if it is not connected, offer "connect buffer" first.

- **Period.** Default is the last 30 days against the 30 days before, in the Buffer account's time zone (`get_account` gives it). The editor can name another period; use the same length for the one before it (the command refuses a prior period of a different length).
- **One post** ("how did this reel do"): find it with `list_posts` / `get_post` and read its metrics. Answer directly. No file, no command.
- **Many posts or totals** (the week or month, best posts, per network): read with `get_aggregated_post_metrics` (per channel, for the period and for the one before) and `list_posts` with metrics for the posts. Save them as one scratch file `projects/insights/insights-found.json`, overwriting it each time, and run `npm run cirg:assistant -- insights --found=projects/insights/insights-found.json`. Do not add up, rank or judge the numbers yourself; explain what the command prints.

```
{ "timezone": "<account time zone>", "period": { "from": "YYYY-MM-DD", "to": "YYYY-MM-DD" }, "prior": { "from": "...", "to": "..." },
  "channels": [ { "id", "name", "service", "current": { <metrics> }, "prior": { <metrics> } } ],
  "posts": [ { "id", "service", "status", "sentAt" or "dueAt", "text", "metrics": { <metrics> } } ] }
```

`service` is `instagram`, `facebook`, `pinterest` or `tiktok`. Metric names: `views`, `reach`, `impressions`, `clicks`, `pinClicks`, `watchTime`, `saves`, `shares`, `follows`, `reactions`, `comments`, `postCount`. Leave out a metric Buffer does not return; do not invent it.

- **How a recipe or article did** ("how did <recipe> do", "how did <article> do"): read the recipe's posts with `list_posts` with metrics (include posts first made on the network), save them as `posts` in `projects/insights/insights-found.json` (same shape as above), and run `npm run cirg:assistant -- match <recipe> --found=projects/insights/insights-found.json`. For an article with no recipe folder add `--link=<article url>` and leave out the recipe. The command matches posts without guessing: exactly where a post record holds the Buffer post ID (it shows the output and version), otherwise by the article's link in the post text, and anything else is `unmatched`. Never match by a similar title, and never match an unmatched post yourself. Show one block per network with that network's own metrics; totals per network appear only for metrics every post in that network reports, and across networks only the post count, reactions and comments are added (views, reach and impressions mean different things per network). A network's total is judged by the 100 rule on its total, and each post keeps its own verdict next to it. If nothing matched, say so plainly and say how many posts are unmatched (for example a Pinterest pin with no link). The 100 rule and the data notes apply as above.
- **Rankings are per network, by that network's own metrics:** Instagram views and reach, Facebook impressions and clicks, Pinterest impressions and pin clicks, TikTok views and watch time.
- **Under 100 reach or impressions** (TikTok: reach when present, otherwise views) the command gives raw counts with "too few views to judge": say that, and give no rate and no best or worst. A network with no views metric the rule knows (for example YouTube) is not judged at all: the command says there is no rate; do not call that "too few views". The scratch file is never listed as output, and nothing is logged.
- **Data notes.** The command lists the notes that apply (`dataNotes`); put each one in a single line under the answer, and only those that apply, and none when none applies (the list can be empty): TikTok numbers look unreliable; posts older than about 30 days no longer refresh; a metric Buffer is known to leave out for a network (for example saves, shares and follows on Instagram) is missing or `0`; and, only when the answer shows channel totals, only posts Buffer can see are counted. A real `0` on a metric the network does report is not a note.
- **Saving.** Only when the editor asks ("save this"), write the answer to `output/insights/<date>-<topic>.md`.
- **Never** call a Buffer tool that is not in the allowed list under "Rules that never change" for any of this.

## Buffer, and which agents have it

Buffer is read through its own MCP server (`buffer`), signed in once in the agent, in Claude Code, Codex and Cursor only. When a question first needs Buffer and it is not added, offer "connect buffer" and follow `cirg-schedule-posts` for the same sign-in. On any other agent, still answer the progress question, and say in one plain sentence that performance (how posts did) needs Claude Code, Codex or Cursor.

`npm run cirg:doctor` lists the sources the assistant can use (the WordPress login saved, the Buffer server added). A missing source only limits some answers; the assistant is never "not ready".
