---
name: cirg-create-roundup-draft
description: Draft a Cook It Real Good recipe roundup (a post collecting several published recipes around one theme), from theme and keywords to an approved recipe list saved as a result file. Use when an editor asks for a roundup, a recipe collection or an "N recipes for X" post. A single finished recipe belongs to cirg-create-recipe-draft.
---

# CIRG Create Roundup Draft

The user is a content editor, not a developer: plain English, no raw JSON, command output or tool names unless asked; explain any problem in one sentence with what to do. A **recipe roundup** collects several recipes around one theme. The recipes are ones already published on Cook It Real Good; another site's recipe goes in only when the editor gives its link. A guide or buying article ("Best Air Fryers") is not a roundup: say so and stop.

The flow: **inputs, then existing roundups, then the recipe list, then approval, then the result file, then the log.** The skill ends at the saved list: it writes no article and sends nothing to the website.

## Asking questions

One question per message, then wait. Ask with your question tool (for example `AskUserQuestion`): 2-4 clickable single-choice options, recommended first, marked "(Recommended)". Typing is only for the tool's "Other" choice. Skip any question already answered. With no question tool, use numbered options and "Reply with the number."

## Step 1. Preflight

Run `npm run cirg:check cirg-create-roundup-draft`. The skill starts with no account. Notion is optional, only for the keyword lookup in Step 2: if it is not `ready`, skip that lookup and ask for any keyword still missing, without mentioning Notion first. Never ask for a secret in chat and never read `.env`.

## Step 2. Inputs

| Input | Where to look, in this order |
| --- | --- |
| Theme | 1. the message, 2. ask. |
| Focus keyword | 1. the message, 2. an attached document, 3. the keyword research files (an `approved` line for the theme in `output/keywords-research.md`, with its full row in `projects/<roundup>/keyword.md`), 4. Notion: run `npm run cirg:keywords lookup "<theme or keyword>"` (read-only; exit code 3 and `found: false` mean no row; exit code 5 with `"via": "notion-mcp"` means look the row up yourself in its `table` with your Notion tools, reading only the columns in `read`), 5. ask. |
| Related keywords | Same order. `projects/<roundup>/keyword.md` keeps them in its "related keywords" row, and the `lookup` result has `related`. |
| The editor's own recipe list | The message or a document. Optional. |

`<roundup>` is the **roundup folder**: the focus keyword in lowercase with hyphens (`easy salmon recipes` → `easy-salmon-recipes`).

All of theme, focus keyword and at least one related keyword must be known before Step 3. Show what you found and where it came from ("Focus keyword: x, from Notion"). Confirm a keyword from Notion or a guess with one clickable question; one the editor typed needs none.

## Step 3. Search the site

Run `npm run cirg:roundup -- find "<word>" "<word>" ...`, one argument per search. A search needs all its words and reads recipe names and post text, so search widely with short terms: the theme, each ingredient or dish it covers (a "seafood" theme: `seafood`, `fish`, `salmon`, `shrimp`, `tuna`), and the focus and related keywords. The result has `recipes` (published, each with `recipeId`, `name`, `link`, `summary`), `roundups` (published roundups that mention a search word) and `notFound`.

If an entry in `roundups` covers the same theme (judge by its title; a mere mention does not count), show its title, link and date and ask: "Write a new angle (Recommended)" or "Stop". On a new angle, ask what the angle is, or offer two or three that the found recipes support. On stop, log the run as in Step 6 with `--status=failed`. Updating the old post is out of scope.

## Step 4. Build the list

- **The editor gave a list:** use it, in their order. Run `find` with their links or recipe names to get each one's `link` and `recipeId`. Tell them any entry you could not find on the site and ask for its link. Add your own suggestions only when they ask.
- **No list:** propose the recipes from the search that clearly fit the theme, each with one short reason. Open a recipe's link when its name and summary do not settle whether it fits.

A numbered list in chat: name, link, one reason. The editor adds, removes and reorders in plain words; show the whole list again after each change. A recipe they name that you do not have: `find` it first.

**Another site's recipe** goes in only when the editor gives its link; record the name they give (or ask for it) and the link. Cook It Real Good recipes stay the majority of the list: if a link would break that, say so and ask what to drop or add.

**Fewer than 5 recipes** (5 or more is recommended, not required): say how many you have and ask: "Widen the theme" (name the wider theme and how many more recipes it finds), "Add links" or "Continue with these". Continue as it is when they want. **None:** say the site has no published recipe for this theme, offer a wider theme or their own CIRG links, and stop if that leaves none.

The theme is the editor's: never change the theme without asking. Never pad the list: every entry fits the theme, even when that leaves it short.

Then ask: "Is this list okay?" ("Approved" / "Change something"). Loop until "Approved".

## Step 5. Save the result file

Write `output/<roundup>/recipe-list.md`, overwriting it on a later revision:

```
# <theme>: recipe list

- Theme: <theme>
- Focus keyword: <keyword>
- Related keywords: <keywords, comma separated>
- Angle: <only when an existing roundup covers the theme>

| # | Recipe | Link | Source | Recipe ID |
| --- | --- | --- | --- | --- |
| 1 | <name> | <link> | Cook It Real Good | <recipeId> |
| 2 | <name> | <link> | <other site's domain> | |

## Please check

- <fewer than 5 recipes, a keyword that was a guess; leave the section out when there is nothing>
```

Give the editor the file path.

## Step 6. Log, then wrap up

First add one row: `npm run cirg:log -- add draft-roundup --title="<theme>" --status=done --path=output/<roundup>/recipe-list.md --notes="<the Please check items in one short line, or leave out>"`. Use `--status="partly done"` if the editor stopped with a list not yet approved (save what there is first), or `--status=failed` with the reason in `--notes` if there is no list. Never show the command or its output; at most say "I added this to your log".

Then say in plain words: the theme, how many recipes, the file path, and any Please check item.

## Never

- Create, change or publish anything on the website.
- List a recipe you did not find with `find`, other than another site's link the editor gave.
- Ask for or read a secret.
