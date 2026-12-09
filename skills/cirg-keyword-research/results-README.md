# Keyword research results

This folder holds your keyword research, so you can open it any time.

- `keyword-results.csv`: every keyword you have checked, one row each, with its outcome (approved, rejected, did not pass filter, no data, not cooking), the date, SV, KD, passing countries, trending month and the related keywords you picked for it. Open it in Excel or Sheets. The agent uses it to tell you when a keyword was checked before.
- `run-<date>.md`: the table of one check. `run-<date>.json` is the same run for the tool.
- `related-<date>.md`: the related ideas from one lookup. `related-picks-<date>.json` is what you picked, for the tool.
- `run-<date>-summary.md`: the summary of that run after your approvals.
- `input-*.txt` and `decisions-*.json`: what you gave and what you chose, for the tool.

To make a new one, ask your AI agent: "run keyword research".

Nothing here is uploaded by itself. The agent only adds keywords to Notion after you say yes. Deleting `keyword-results.csv` makes the agent forget what was checked before.
