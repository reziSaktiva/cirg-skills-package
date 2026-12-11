# 0016. Keyword research: Ahrefs, input from the editor, results file first, Notion last

Status: accepted (supersedes 0009)

The editor gives keywords (typed or CSV); Notion is no longer a queue ("AI Processing" is ignored). Data comes from the Ahrefs API v3 (`GET /v3/keywords-explorer/overview`, one call per country, `AHREFS_API_KEY` in `.env`), replacing DataForSEO. The plan needs API access (Lite or higher). The official Ahrefs MCP is not used: Ahrefs does not permit calling it from scripts.

Flow, with the logic in tested CLI code and the conversation in the skill: `cirg keywords check` (already in `results/keywords/keyword-results.csv`? the editor chooses to re-check), the model's cooking check (the editor chooses what to keep), `estimate` (a command of its own, since npm drops flags without `--`) then `run` (5 countries: USA, Canada, Australia, UK, New Zealand; at most 25 keywords per run), the editor approves, `save` (every outcome goes to the results file; a re-check replaces the row), then optionally `notion` (create or update by Focus Keyword; KD and SV come from the best passing country; existing Country options only; the Keyword Status is never read or written).

Rules: a keyword passes when SV > 1000 and KD < 30 in the same country. Rank: USA first, then SV descending, then KD ascending (lowest first). The old tier and score rules are gone. The "checked before" check uses only the local results file, never Notion, because SV and KD change.

Optional related keywords, after the summary: for up to 5 approved keywords, `related-estimate` (spends nothing) then `related` (Ahrefs `GET /v3/keywords-explorer/related-terms`, USA only, `order_by=volume:desc`, `limit=20`, `select=keyword,volume,difficulty`, one call per keyword; about 21 units per row, 420 per keyword). The editor picks ideas and they start the normal flow again at the already-checked step. Ideas are suggestions only and never skip the 5-country check.

Picked related ideas are also saved on the focus keyword they came from: `related-save` writes the `related_keywords` column of the results file, and `related-notion` writes the text column "Related Keywords" in the Notion table (the admin adds that column once; the other columns are unchanged). A cell that already has related keywords is only changed after the editor chooses add or replace (exit code 4 asks for the choice; replace keeps the old list in the Note). The recipe draft skill reads them back with `keywords lookup`.

Left out of v1: a recommended article word count (Ahrefs has none; the top-10 word counts need a Rank Tracker project or a second tool). The `Previous values` note line on Notion updates is kept.

Not yet verified against a live key (the related-terms call included: country code case, and whether `limit` above the plan row cap is cut down or rejected): the shape of `volume_monthly_history`, the supported country codes, the unit cost per call (estimated at about 56 units per keyword per country), and the free `subscription-info/limits-and-usage` ping used by `cirg check`.
