# 0032. A read-only assistant for progress and insights: Buffer through the agent, WordPress through the CLI

Editors take each recipe through the **recipe workflow** in chat, one skill per step. Nothing yet answers the questions around it: where a recipe is and what comes next, and how its posts and article are doing. A new skill, `cirg-assistant`, is the one front door for those questions. It only reads; every write stays in the job skill that owns it.

**The recipe workflow** (eight steps; the team cooks and tests the recipe, so step 2 is never a skill):

| # | Step | Done by |
| --- | --- | --- |
| 1 | Keyword research | `cirg-keyword-research` |
| 2 | The final recipe, cooked and tested | by hand, on purpose |
| 3 | The article draft | `cirg-create-recipe-draft` |
| 4 | Edit the images | `cirg-image-edit` (all eight roles in one run) |
| 5 | Put images into the draft | `cirg-image-edit` (ADR 0038), or by hand |
| 6 | Post the images | `cirg-schedule-posts` |
| 7 | Short video, then post it | `cirg-create-short-videos`, `cirg-schedule-posts` |
| 8 | Full video, then post it | `cirg-create-full-videos` (version one; version two is separate, 0031), `cirg-schedule-posts` |

- **One skill, read-only, always installed.** `cirg-assistant` answers "where is `<recipe>` and what's next" and "how did it do" together, because editors ask both at once. It is not a chosen job (0025). The doctor never marks it NOT READY: it lists which sources work (the WordPress login saved, the `buffer` server added), and a missing source only limits answers. It never calls a write tool: no `create_post`, `edit_post` or `delete_post`, no WordPress write ability. A fix it spots is proposed, and goes through the skill that owns it, after the editor's "yes".
- **Sources in version one: Buffer analytics and WordPress.** Checked live on 2026-12-18 with the team's account. Buffer's MCP returns totals over a date range (`get_aggregated_post_metrics`) and per-post metrics (`includeMetrics`) for Instagram, Facebook, Pinterest and TikTok, on the normal sign-in, including posts first made on the network (`via: network`). The per-post metrics differ by network (Instagram: views, reach, saves, shares, follows; Facebook: impressions, reach, clicks; Pinterest: impressions, pin clicks, saves; TikTok: views, reach, watch time). Totals carry only reactions, comments, post count and engagement rate when a channel lacks the rest. WordPress has the public API (365 posts, categories, links, Yoast head fields) and, with an application password, Yoast's read abilities through the MCP adapter: SEO data with the focus keyphrase, and SEO, readability and inclusive-language scores for the ten most recently modified posts. Website traffic and search rankings are left out: nothing is connected, and the Ahrefs MCP here is scoped to `keywords-explorer,subscription-info` (0022). Notion is left out.
- **Buffer sign-in on demand, Tier 1 agents only.** The `buffer` entry is added today only when an editor chooses posting (0030). The first time a question needs Buffer, the agent offers "connect buffer" and runs the same flow (`cirg mcp buffer`, restart, Authenticate). On other agents the assistant still answers about progress and articles, and says performance needs Claude Code, Codex or Cursor.
- **WordPress: public first, the editor's own login for Yoast.** Titles, dates, categories and links come from the public API. The saved application password (0004) is used only for the Yoast read abilities, by the CLI, since the agent never reads `.env`. Whether an Editor-role account may call them is not yet known (only an administrator login was tried), so a smoke-checklist step settles it.
- **Progress is read, not stored.** From this editor's work folder: the logs, `output/<recipe>/`, the post records (`buffer.json`) and the draft files in `projects/<recipe>/`; plus two team-wide checks: whether the article is live (`src/posts/live-article.mjs`) and what Buffer shows posted for its link. Another editor's local work is not visible, and step 1 is not tracked (its status lives in Notion). Each step shows `done`, `not started`, `by hand` or `not tracked`. Step 5 is `done` when the recipe's `draft/wordpress.json` says images were set, and otherwise `by hand`, which never holds up the next step.
- **Matching an article to its posts never guesses.** Exact where a post record holds the Buffer post ID for the recipe version. Otherwise by the article's link in the post text (the Facebook, Instagram and TikTok posts read had one; the one Pinterest pin read had no link field). Anything else is shown as "unmatched", never matched by a similar title.
- **Simple questions go direct; calculations go through the CLI.** A lookup (one post's metrics, an article's SEO, finding an article) is answered by the agent from Buffer or WordPress with no file and no CLI. Totals, rankings and the "too few views" judgement over many posts (the arithmetic, 0009) are done by `cirg` from a scratch file the agent writes in `projects/insights/`, overwritten on the next question and never listed as output. The assistant writes no log row and saves no answer unless the editor asks, and then to `output/insights/<date>-<topic>.md`.
- **No rate or ranking from fewer than 100.** Under 100 reach or impressions the CLI shows the raw counts with "too few views to judge" and makes no best-or-worst call. The live samples would fail it: a rate of 13.64% from 22 reach, and 50% from 6 TikTok viewers.
- **A data note under any answer a limit touches.** TikTok numbers look unreliable (a video with a reaction and no views); Buffer stops refreshing a post about 30 days after it is sent (20 days on X, 90 on YouTube), so old numbers are fixed; a metric the network leaves out shows as `0`; and only posts Buffer can see are counted.
- **Six questions in version one:** where a recipe is and what's next; how a recipe or article did on social; how we did this week or month (default last 30 days against the 30 before, in the Buffer account's time zone); which posts did best, per network; an article's SEO state, including whether numbers in the title and meta description agree; and finding an article among the 365.

## Considered Options

- Separate skills for progress, for insights, or for each source: one more place to look for the same question, and the same Buffer and WordPress rules written twice.
- An "insights" job editors choose at setup: most editors would never choose it, and the front door would not be there when they ask.
- The agent adds up the numbers: quick, but sums, rankings and the "too few views" rule would be done by the model, untested (0009).
- Matching by similar title when there is no link or post record: fills the table, but a wrong match reads as a fact.
- A progress tracker in Notion or a new database: a second place to keep in step. The folder, Buffer and the site already know.
- Traffic and search rankings in version one (Search Console, Analytics, a wider Ahrefs scope): useful, but nothing is connected, and the first version should ship on what was checked.
- Letting the assistant fix what it finds (post, edit SEO, change settings): one login reaches every channel and the whole site's SEO settings, and the saved WordPress login can reach write abilities. Read-only keeps that risk out.
- Saving every answer and logging each question: the other skills log work, and a question is not work.

## Consequences

Built and unit-tested (progress, insights, match and article). The live checks are still open and are on the smoke checklist (`docs/SMOKE-CHECKLIST.md`): that an Editor-role WordPress account can call the Yoast read abilities; that Buffer's TikTok figures match TikTok's own analytics before the assistant relies on them; and the live Buffer question on each Tier 1 agent (both go on the smoke checklist).

Decided later: putting images into the draft (step 5, ADR 0038). Left for other decisions: full video version two (0031, independent of this); traffic and search data; and three things found while checking, none of which change this design: a published article whose title says 7 recipes and whose meta description says 8, the YouTube channel not yet connected in Buffer (the full video cannot post until it is, 0030), and the WordPress public users list showing authors.
