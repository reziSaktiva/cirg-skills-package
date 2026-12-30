# 0008. `cirg references fetch`, auto-run when missing or older than 7 days

Status: accepted. Which posts are fetched is changed by ADR 0039: recipes and roundups apart, plus the voice posts

`cirg references fetch [--count N]` pulls the N (default 10) latest published articles from the public WordPress API into `reference/articles/` and regenerates the link index in `reference/`. No credentials needed. `cirg check cirg-recipe-draft` reports references as missing or older than 7 days; the skill then runs the fetch itself before drafting and tells the admin. Admins can also run it by hand.

Rejected: manual only (silent staleness); fetch on every run (slower, repeated API calls).
