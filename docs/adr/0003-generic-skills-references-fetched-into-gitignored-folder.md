# 0003. Generic skills; references are fetched into a gitignored `reference/` folder

Status: accepted (supersedes the Notion-hosted house style idea). Which posts are fetched is changed by ADR 0039

The skills hold only generic procedure (the repo was private because of the brand fonts, see ADR 0013; it is public now). Notion is used only for the keywords table (`NOTION_KEYWORDS_DB`); `cirg-recipe-draft` does not use Notion. The WordPress URL lives in `.env`.

Examples of the current house style are fetched, not committed: a skill/command pulls the 10 latest published articles from the site's public WordPress API into `reference/articles/` in the admin's working folder (gitignored) as markdown. `cirg-recipe-draft` reads them as live voice/format examples. `reference/` is organised by type so later skills can add `reference/images/` (thumbnail references) and a separate `assets/` folder for the thumbnail and video skills.

Scope now: `cirg-recipe-draft` and `cirg-keyword-research` only. Image/thumbnail/video references are out of scope until those skills are built.

Written rules (post template, block markup, output format) stay in the skill's `references/` in the public repo: they describe structure, not secret content. `reference/articles/` supplies voice and format examples; the link index is generated into `reference/` by the same fetch.

Rejected: Notion style table/page (recipe-draft needs no Notion); private npm package (npm auth, release per change); WP plugin style endpoint (extra plugin work).
