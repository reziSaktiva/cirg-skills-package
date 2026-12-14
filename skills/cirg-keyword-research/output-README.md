## Keyword research

- `output/keywords-research.md`: every keyword you have checked, one line each, with its status (approved, rejected, did not pass filter, no data, not cooking), the date, country, SV and KD. Approved keywords show their recipe folder. The agent reads this file to tell you when a keyword was checked before, so keep the table as it is.
- `projects/<recipe>/keyword.md`: the full row of one approved keyword (passing countries, trending month, the related keywords you picked). The recipe folder is named after the focus keyword, like `projects/air-fryer-garlic-bread/`.
- `projects/keyword-research/<date>/`: the working files of one check: your list (`input.txt`), the Ahrefs data, the table (`run.md`), your choices (`decisions.json`), the summary (`run-summary.md`) and any related-keyword ideas.

To make a new one, ask your AI agent: "run keyword research". Nothing is uploaded by itself: the agent only adds keywords to Notion after you say yes.
