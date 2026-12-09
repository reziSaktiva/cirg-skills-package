# 0009. Keyword research logic lives in the CLI; the skill previews and confirms

Status: superseded by 0016 (the principle stays: rules live in tested CLI code, the skill only converses and confirms; the Notion-queue flow and DataForSEO are gone)

`cirg keywords plan` reads `AI Processing` rows from the keywords table (`NOTION_KEYWORDS_DB`), calls DataForSEO, applies the KD/SV/Country/Tier rules and saves the plan to `results/keywords/keywords-<YYYY-MM-DD-HHMM>.json` plus a readable `.md` table of the same rows, and writes nothing to Notion. The admin can open the table in `results/keywords/` and look it over before anything is filled in. The skill also shows the preview and asks the admin to confirm. `cirg keywords apply <plan-file>` then writes that exact plan to Notion (status set last, Note appended, existing options only). Rules are deterministic, unit-tested code (ADR 0006), so the model cannot miscalculate or invent values. The table is fixed by `.env`: the skill no longer asks which table, nor uses Notion memory.

Rejected: keeping the rules in SKILL.md with generic CLI calls (relies on the model following ~400 lines of rules each run).
