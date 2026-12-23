# How to do keyword research

This guide shows how to find out which keywords are worth writing about. You give the agent a list of keywords. It checks them in Ahrefs and shows you the good ones. You decide what to keep. Nothing goes into Notion unless you say yes.

## Before you start

- Say **"set me up"** once if you have not connected your accounts. Keyword research needs **Ahrefs** (always) and **Notion** (only if you want to add keywords there). See `START-HERE.md`.
- Have your keywords ready: type them in chat, or send a CSV file (one keyword per line, or the first column). If your list is in Excel, save it as CSV first.

## Start

Open this folder in your agent and say:

> do keyword research

Then send your keywords. The agent asks questions one at a time. Answer by clicking an option or typing.

## What happens, step by step

1. **Connection check.** The agent checks that Ahrefs (and Notion) are connected. If something is missing, it shows you one command to run.
2. **Already checked?** The agent looks in `output/keywords-research.md` for keywords you have checked before. For those, it asks which ones to check again. Numbers change over time, so checking again is fine. It replaces the old row.
3. **Cooking check.** The agent points out keywords that do not look like cooking or food. You choose which of those to keep: some, all or none.
4. **Cost estimate.** The agent tells you how many keywords it will check and about how many Ahrefs units that costs. **Nothing is spent until you say yes.** You can cancel here.
5. **The check.** Each keyword is checked in five countries: USA, Canada, Australia, UK and New Zealand. One run takes at most **25 keywords**. If you gave more, the rest wait and the agent offers to check them next.
6. **Results.** You get a table with the keywords that are worth writing about, best first.
7. **You approve.** You choose which of the good keywords you want: some, all or none.
8. **Notion (optional).** The agent asks "Add the approved keywords to Notion?" If you say yes, it adds each one, or updates it if that Focus Keyword is already there. If you say no, the keywords stay in your keyword research files only.
9. **Summary.** You see the approved keywords and what happened to every other keyword.
10. **Related ideas (optional).** The agent can look up ideas related to your approved keywords (up to 5 keywords, up to 20 ideas each, USA only). It tells you the cost first and waits for your yes. You pick the ideas you like and they go through the same steps again, starting at "Already checked?". The ideas you pick are also saved as **related keywords** of the keyword they came from: in that keyword's `keyword.md`, and in Notion if you said yes to Notion. If that keyword already has related keywords, the agent asks whether to add the new ones or replace them. Related ideas are never approved or added to Notion as keywords of their own without the normal steps.

## What "worth writing about" means

A keyword is worth writing about when, in at least one of the five countries, **both** are true in that same country:

- **SV** (searches per month) is above 1000.
- **KD** (how hard it is to rank, lower is easier) is below 30.

The best keywords come first: USA first, then the biggest SV, then the lowest KD. The table also shows the **trending month**, which is the month with the most US searches in the last year, for every keyword checked. It is also written into the Notion "Google Trend" column when the table has it. It helps you plan when to publish.

## Where your keyword research is

| File | What it is |
| --- | --- |
| `output/keywords-research.md` | Every keyword you have ever checked, one line each: status, date, country, SV, KD, and the recipe folder for approved ones. |
| `projects/<recipe>/keyword.md` | One approved keyword in full: passing countries, trending month and the related keywords you picked. The recipe folder is named after the keyword (`projects/beef-stew/`), and the draft, images and videos for that recipe use the same name. |
| `projects/keyword-research/<date>/run.md` | The table of one check. `run-summary.md` next to it is the summary after your approvals, and `related.md` the related ideas from one lookup. |

The other files in a run folder (`.json` and `.txt`) are for the tool. Leave them alone. Deleting `output/keywords-research.md` makes the agent forget what was checked before.

## Good to know

- **Ahrefs units cost money.** The agent always shows the estimate first. Do not ask it to run the same keywords twice in a row.
- **Notion is last.** It is only written after your yes in step 8. The Notion "Keyword Status" is not used by this skill.
- **Country in Notion.** If a country does not exist as a choice in the Notion Country column, the agent tells you. Ask the Notion admin to add it.
- A keyword that is too short, too long or contains a comma cannot be checked. The agent lists these for you.
- Stuck? See `TROUBLESHOOTING.md`.
