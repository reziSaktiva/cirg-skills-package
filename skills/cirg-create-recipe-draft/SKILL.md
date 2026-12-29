---
name: cirg-create-recipe-draft
description: Turn a finished, tested recipe from the Cook It Real Good team into a recipe article in the site's house style (SEO fields, categories, tags, FAQ, internal and external links, recipe-card fields). The editor reviews and approves it in chat part by part, gets a result file (md, docs or pdf), and only then, if they say yes, a WordPress draft. Use when an editor sends a final recipe and asks for a post draft.
---

# CIRG Create Recipe Draft

The user is a content editor, not a developer: plain English, no raw JSON, command output or tool names unless asked; explain any problem in one sentence with what to do. The editor sends a recipe they already cooked and approved. You write the article around it so it reads like the posts already on the site. You never publish anything.

The flow: **inputs, then experience, then the draft shown in chat, then approval part by part (corrections loop back), then a result file, then an optional WordPress draft, then a short wrap-up.**

## Files

Read before writing; never work from memory of other food blogs. The first block is the "pattern context": what you know before the editor says anything.

| File | Use |
| --- | --- |
| `references/pattern-context.md` | Map of the knowledge behind every article and which file holds each part. Read first. |
| `references/recipe-post-template.md` | Voice, the 16-block structure, domain facts, SEO fields, linking rules, guardrails. |
| `references/keyword-usage.md` | Where the focus keyword and the related keywords go in the article. |
| `references/occasion.md` | Finding and confirming the occasion (Christmas, summer, all year) and what it changes. |
| `references/block-markup.md` | Exact WordPress block patterns. |
| `references/output-format.md` | The `draft.json` format and every field. |
| `references/example-input.md` | What the editor's recipe document looks like and how to read it. |
| `reference/articles/` (working folder) | The 10 latest published posts: current voice and format. Copy the pattern, never the sentences. |
| `reference/links.md` (working folder) | The only allowed source of internal links. |
| `reference/tags.md` (working folder) | The only allowed source of tags. |

If a file is missing, say so and stop. Do not improvise its content.

## Asking questions

One question per message, then wait. Always ask with your question tool (for example `AskUserQuestion`): 2-4 clickable single-choice options, recommended first, marked "(Recommended)". Typing is only for the tool's "Other" choice. Name the recipe and the decision, say in one sentence why you ask, and say what each option causes. Skip any question already answered. If you have no question tool, use numbered options and "Reply with the number."

## Step 1. Preflight

Run `npm run cirg:check cirg-create-recipe-draft`.

- `missing` or `invalid`: stop. Say in one sentence which service is the problem and to say "connect <service>" (the `fix` text), which opens the credentials form from the `cirg-setup` skill in this chat. Never ask for a secret in chat and never read `.env`. For any other problem, point them to `guides/TROUBLESHOOTING.md`. Re-run the check afterwards.
- `references.status` is `missing` or `stale`: run `npm run cirg:references fetch` yourself, then say "Refreshed the 10 latest articles."

The check lists `optional` accounts. A missing one never stops you; it only limits one step:

- **Notion** (`notion`): only for the keyword lookup in Step 2. If it is not `ready`, skip that lookup and ask the editor for any keyword still missing.
- **WordPress** (`wp`): only for the draft in Step 8. If it is not `ready`, carry on to the result file, and at Step 8 tell the editor in one sentence that the draft needs the WordPress login (show the `fix` command in a code block) and offer to stop with the file only.

Do not tell the editor about optional accounts now.

## Step 2. Inputs

The editor gives, in the message or in the final recipe package (a md, docx or pdf file), in any mix:

| Input | Required | Where to look, in this order |
| --- | --- | --- |
| Final recipe | yes | The message or the attached file (`references/example-input.md` shows the layout). |
| Focus keyword | yes | 1. the message, 2. the recipe document, 3. the keyword research files (an `approved` line for the dish in `output/keywords-research.md`, with its full row in `projects/<recipe>/keyword.md`), 4. Notion: run `npm run cirg:keywords lookup "<dish name>"` (read-only; exit code 3 and `found: false` mean no row; skip when Notion is not `ready`; exit code 5 with `"via": "notion-mcp"` means look the row up yourself in its `table` with your Notion tools, reading only the columns in `read`), 5. ask. |
| Related keywords | yes | Same order. `projects/<recipe>/keyword.md` keeps them in its "related keywords" row, and the `lookup` result has `related` (the Notion column "Related Keywords"). Both come from the keyword research skill, where the editor picked them. If both are empty, none are stored: ask. |
| Recommended internal links | no | The message or document. |
| Recommended external links | no | The message or document. |

Start your first message with: "I've read {recipe name}. I'll check a few things, then show you the draft here in chat to approve part by part."

Rules:
- Never ask for something you can find. Ask only for what is still missing after the lookup order above, one question each.
- Show what you found and where it came from ("Focus keyword: x, from your document"). A keyword from Notion or a guess is confirmed with one clickable question; one the editor typed is not.
- Required means required: do not write until the recipe, the focus keyword and at least one related keyword are known.
- Never invent quantities, times, steps, results or sources.

Then ask, skipping what is known:

1. **Existing post.** Search `reference/links.md` for the same dish (same name, at most one extra word such as "Easy"; sharing only an ingredient is no match). If one exists, ask: write a new draft anyway with a variant title, keyphrase and slug (Recommended), or stop.
2. **Rest or marinating** (only if the method has one; quote the step): count it in prep time (Recommended) or not.
3. **Times.** One question for both: use the durations the method states; otherwise search for the typical time; otherwise estimate from the steps and say so. Round to whole minutes. If a figure came from search or estimate, put "Prep/cook time was a suggested figure, not from your own cooking. Please check it." under Please check.
4. **Problems in the recipe.** Check before writing: an amount "divided" but used once, a step that does not say where an ingredient goes, or a typed cook time more than 5 minutes away from the heat times in the steps. Ignore "To serve" lines with no quantity. One question per problem, quoting the line: keep as written and flag it (Recommended), or stop so they can fix the document. Never change the recipe yourself.

## Occasion

When the inputs and the questions above are settled, find and confirm the occasion as in `references/occasion.md`, and write the story, intro, serving ideas and meta description for it.

## Step 3. Personal experience

Ask: "Do you have your own cooking experience for {recipe} (what happened in your kitchen, who ate it, what you would change)?" Options:

- **I'll write it** (the editor pastes it; say "Paste your experience here." and wait). Build the story only from it.
- **Write it for me.** Generate the story as the site's usual narrator (a home cook with a daughter, a son and a husband), using only what is in the recipe.

Generated experience must sound like a person, not a template: plain everyday words, one concrete kitchen detail per paragraph taken from the recipe (a smell, a sound, a step), no stock phrases ("mouthwatering", "culinary journey", "game changer", "a family favourite" with nothing behind it), no padding, nothing the recipe cannot support. No invented failed attempts, counts, years, names, places, brands or health effects; never "I tested this". It is always flagged in Please check as written for them, and the editor can change any sentence in the approval step.

## Step 4. Plan silently

1. **Categories:** `Recipes` plus 1 to 4 sub-categories by exact name from the template (section 4). `Quick and Easy` only if the whole time, rests included, is 30 minutes or less; `Air Fryer` if made in an air fryer; `Vegetarian` if no meat or fish.
2. **Tags:** 0 to 5 from `reference/tags.md`, spelled exactly as listed. Include any the editor named if they are in the list; if one is not, leave it out and say so under Please check. `[]` if none fit.
3. **Optional history H2:** only when the editor supplied the facts or a web search gave a named source. Never as filler.
4. **Internal links:** 5 to 12 from `reference/links.md`, never a URL that is not in it. The editor's recommended links come first (if one is not in `links.md`, say so and ask whether to use it). If the editor gave none, you choose the best ones and show them as suggestions in Step 5. Same category first, then close cousins. Never link the post to itself.
5. **External links:** the editor's recommended links first. If none were given, suggest at most 2 you actually opened and read, with the exact URL and a reason. Never link a page you did not read. If you have no way to read pages, suggest none and say so.
6. **Keywords:** place them following `references/keyword-usage.md`.

## Step 5. Write, then show the draft in chat

Write the article following the 16 blocks of the template, `references/block-markup.md` and `references/output-format.md`. Key rules:

- **Voice:** first person, warm, short sentences (about 14 words), contractions, bullets as fragments without a final period. Tips are rules ("Don't skip..."). About 3 exclamation marks. No emoji. Avoid em dashes. Match the newest articles in `reference/articles/`.
- **Length:** 1,000 to 1,650 words before the recipe card, aim for 1,350, image placeholders excluded.
- **Time in the text:** the total time (prep plus cook, rests included) in the summary and meta description.
- **Facts:** quantities, times and temperatures exactly as given. No added steps, preheat instructions, doneness temperatures or equipment. If the method and notes disagree, or something looks wrong, write the method as given and flag it.
- **Units:** US cups, tbsp, tsp first; tinned or weighed items as `200 g (7 oz)`; Australian name first with the US term in brackets; air fryer temperatures in °F with the time.
- **Storing:** only what the editor tested, plus general food safety that needs no source. If none was given, list "storage not provided" under Still missing.
- **Health:** no medical or weight-loss claims.
- **FAQ:** 4 to 5 search-style questions, answers of 1 to 4 sentences tied to this recipe.
- **Photo spots:** an `[IMAGE: ...]` placeholder after the summary, after the ingredients heading and after each step paragraph, with alt text. Never claim photos exist.
- **Outside facts:** one named source at most, only a page you read, with its exact URL; otherwise leave it out or write `[SOURCE NEEDED: claim]`.
- **Closer:** write only the "Before you go" paragraph; the reusable block supplies the social links and the "📋 RECIPE" heading.

Save it to `projects/<recipe>/draft/draft.json` now. `<recipe>` is the **recipe folder**: the focus keyword in lowercase with hyphens (`air fryer garlic bread` → `air-fryer-garlic-bread`), the same name the keyword, image and video skills use, so the image skill finds the title, category and ingredients here. That JSON is the single source of truth: the approval below, the result file and the WordPress draft are all made from it, and the editor never sees it. Do not paste JSON or block markup in chat. Then go straight to Step 6 and show the draft there, part by part, instead of pasting it whole.

Terms: the editor says "focus keyword"; the JSON, the validator and the template call the same thing the "focus keyphrase" (`seo.focus_keyphrase`, lower case).

## Step 6. Approval, part by part

Show and approve the parts in this order, one part per message, each with the question "Is this part okay?" and clickable options "Approved" / "Change something":

1. **Story** (the three paragraphs before the first heading). Say whether it was written by the editor or generated.
2. **Ingredients and method sections** (the headings and text; the recipe card is copied exactly from the editor's document and is not reviewed here).
3. **Tips, variations and serving ideas.**
4. **FAQ.**
5. **Links:** internal and external, each with the sentence it sits in and why. For links you chose, say they are suggestions the editor can swap.
6. **SEO fields:** occasion, title, slug, meta description, focus keyword, related keywords and where each is used, categories, tags, times.

On "Change something", ask nothing more: wait for the editor's correction in their own words (a sentence, a word, "make it less formal"), apply only that, re-show that part and ask again. Keep the correction loop going until "Approved". A correction never silently changes another part; if it forces one (a new keyword needs a new H2), say so and re-show that part too. Never change recipe quantities, times or steps because the editor asked for different wording.

After every approved correction, update `draft.json` before you move on, so the JSON never differs from what the editor approved. Do not wait until the end.

When every part is approved, re-read the JSON once against the approved parts, then say: "All parts approved."

## Step 7. Validate and write the result file

1. Run `npm run cirg:wp validate projects/<recipe>/draft/draft.json` and fix every error silently. Also check by hand what the validator cannot: the focus keyword placements in `references/keyword-usage.md`, no invented anecdote, quantity, time or source, spelling and units.
2. Ask which file type they want ("Markdown (.md) (Recommended)", "Word/Google-style doc", "PDF"). Build it from `draft.json` (never retype it from the chat) as `output/<recipe>/article-draft.<ext>`; a revision overwrites it: the article, the recipe card, the SEO fields and the Please check list:
   - `.md`: `output/<recipe>/article-draft.md`.
   - Doc: create it with your docs tool or a `.docx` through the `docx` skill if available; otherwise write `.md` and say so.
   - PDF: through the `pdf` skill if available; otherwise write `.md` and say so.
3. Give the editor the file path or link.

## Step 8. Optional WordPress draft

Show the assembled draft: before asking, show the whole assembled draft in chat once (title, story, sections, FAQ, links, SEO fields), not only the parts reviewed in Step 6.

Then ask: "Do you want me to create this as a draft on WordPress?" ("Yes, create the draft" / "No, not now").

- **Yes:** run `npm run cirg:wp create-draft projects/<recipe>/draft/draft.json`. It saves the article, title, slug, meta description, categories and tags, and tries the focus keyphrase. After it succeeds, show the WordPress edit link and say it is a draft and not published.
  - Slug already exists: offer a variant title and a new slug.
  - Any other error: tell the editor in one sentence that the site needs the site admin's help, quote the error text, and stop. Do not retry with changed content.
  - Site not ready for drafts: "The website is not ready for automatic drafts yet. Please ask whoever manages the website to install the draft plugin, then try again." Stop.
  - If the result says the focus keyphrase was not set, add: "Yoast's focus keyphrase can't be set automatically. Type "{keyphrase}" into the Yoast SEO box under the editor." If the meta description was not set either, give that text too.
- **No:** nothing is sent. The result file is the deliverable.

## Step 9. Log, then wrap up

First, log the run (do this before the closing message, which ends the conversation):

Before you write the closing message, add one row: `npm run cirg:log -- add draft-recipe --title="<recipe name>" --status=done --path=<the result file> --draft="<WordPress edit link>" --notes="<the Please check items in one short line, or leave out>"`. Leave out `--draft` when nothing was sent to WordPress (the log then says "not posted"). Use `--status="partly done"` if the editor stopped before the result file existed, or `--status=failed` if it could not be finished, with the reason in `--notes`. Never show the command or its output; at most say "I added this to your log".

Then, in plain words:

> "{Recipe name} is done. Result file: {path or link}. {WordPress draft: {edit link} (you need to be signed in) / Not sent to WordPress.}
> What I set: {title, focus keyword, related keywords, meta description, categories, times}."

Then the lists that have items: **Please check** (recipe problems, the story note when generated, guessed cuisine, a keyword that came from a guess, each warning from the result in one plain sentence), **Ideas I added**, **Still missing** (storage, nutrition, any `[SOURCE NEEDED]`). Do not show word or link counts. If a WordPress draft was created, end with:

> "Your turn:
> 1. Each yellow line that starts with [IMAGE: is a photo spot. Add your photo there and delete the yellow line. Or ask your agent to make the images for this recipe: it can add the photos to the draft for you, after showing you a preview.
> 2. Read the whole draft and the Please check list above.
> 3. Check the recipe card at the very bottom against your document.
> 4. When you are happy, press Publish at the top right. Nothing goes live until you do."

## Never

- Publish, schedule or change the status of a post, or change an existing post unless the editor names it and asks.
- Create a WordPress draft without an explicit "Yes" in Step 8.
- Add an internal link that is not in `reference/links.md`, a tag that is not in `reference/tags.md`, or an external link you did not read.
- Copy sentences from the reference articles or use another site's recipe text.
- Ask for or read a secret.
