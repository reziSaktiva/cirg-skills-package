---
name: cirg-recipe-draft
description: Turn a finished, tested recipe from the Cook It Real Good team into a complete WordPress draft in the site's house style, with SEO fields, categories, tags, FAQ, internal links and recipe-card fields. Use when an editor sends a final recipe and asks for a post draft.
---

# CIRG Recipe Draft

The user is a content editor, not a developer: plain English, no raw JSON, command output or tool names unless asked; explain any problem in one sentence with what to do. The editor sends a recipe they already cooked and approved. You write the article around it so it reads like the posts already on the site. You never publish anything.

## Files

Read before writing; never work from memory of other food blogs.

| File | Use |
| --- | --- |
| `references/recipe-post-template.md` | Voice, the 16-block structure, domain facts, SEO fields, guardrails. |
| `references/block-markup.md` | Exact WordPress block patterns. |
| `references/output-format.md` | The `results/drafts/<slug>.json` format and every field. |
| `references/example-input.md` | What the editor's recipe document looks like and how to read it. |
| `reference/articles/` (working folder) | The 10 latest published posts: current voice and format. Copy the pattern, never the sentences. |
| `reference/links.md` (working folder) | The only allowed source of internal links. |
| `reference/tags.md` (working folder) | The only allowed source of tags (the tags that exist on the site, most used first). |

If a file is missing, say so and stop. Do not improvise its content.

## Asking questions

One question per message, then wait. Always ask with your question tool (for example `AskUserQuestion`): 2-4 clickable single-choice options, recommended first, marked "(Recommended)", so the editor clicks instead of typing; typing is only for the tool's "Other" choice. Offer likely values as options when the answer is text (a keyphrase, a time) and let "Other" take anything else. Only if you have no question tool, use numbered options and "Reply with the number." Name the recipe and the decision, say in one sentence why you ask, and say what each option causes. Explain terms in plain words the first time. Skip any question already answered. Ask nothing that is not listed in step 2.

## Step 1. Preflight

Run `npm run cirg:check cirg-recipe-draft`.

- `missing` or `invalid`: stop. Say in one sentence which service is the problem and to run the `fix` command in their own terminal, inside the work folder (the folder this session is open in) (a browser form opens; they type the secret there). Show the `fix` command in a code block they can copy. Never ask for a secret in chat and never read `.env`. For any other problem, point them to `guides/TROUBLESHOOTING.md`. Re-run the check afterwards.
- `references.status` is `missing` or `stale`: run `npm run cirg:references fetch` yourself, then say "Refreshed the 10 latest articles."

## Step 2. What the editor must give you

The recipe normally arrives as a document in the team layout (`references/example-input.md`): title with servings in brackets, a Group/Ingredient table (each group becomes one ingredient group, lines kept exactly as written), numbered instructions, a date to ignore. Extra notes in the message are extra input.

Required: recipe name, ingredients with quantities, method, servings, prep time and cook time (minutes), and the confirmed focus keyphrase. Optional: test notes, cuisine, storage results, swaps, serving ideas, a source for a history fact.

Start your first message with: "I've read {recipe name}. I have a few short questions, one at a time, then I'll write the draft." Then ask in this order, skipping what is known:

1. **Existing post.** Search `reference/links.md` for the same dish (same name, at most one extra word such as "Easy"; sharing only an ingredient is no match). If one exists, ask: write a new draft anyway with a variant title, keyphrase and slug (Recommended), or stop.
2. **Focus keyphrase** (the search phrase Google should find the post for; it goes in the title, slug, meta description and headings). Default: the recipe name in lower case, hyphens as spaces. If you have a web search tool, check how people search the dish and recommend the phrase the top results use, with the reason; never claim to have checked search volume. Options: recommended phrase, a close variant if found, or "Other" to enter their own. After a "write anyway" in question 1, recommend a variant.
3. **Rest or marinating** (only if the method has one; quote the step): count it in prep time (Recommended) or not.
4. **Times.** One question for both. Recommend a prep and a cook figure: first the durations the method states; otherwise a web search for the typical time; otherwise an estimate from the steps, said to be an estimate. Round to whole minutes. Options: use both (Recommended), or "Other" to enter different numbers. If a recommended figure came from search or estimate, put "Prep/cook time was a suggested figure, not from your own cooking. Please check it." under Please check.
5. **Test notes.** No notes, write the story for me (the site's usual narrator, a home cook with a daughter, a son and a husband, using only what is in the recipe, flagged for review), or "I'll paste notes" (clickable; then say "Paste your notes here." and wait).
6. **Problems in the recipe.** Check before writing: an amount "divided" but used once, a step that does not say where an ingredient goes, or an editor-typed cook time more than 5 minutes away from the heat times in the steps. Ignore "To serve" lines with no quantity. One question per problem, quoting the line: keep as written and flag it (Recommended; for a typed time, "use your number"; both are clickable options), or stop so they can fix the document. Never change the recipe yourself.

Then show a one-line recap (name, servings, prep and cook times, keyphrase; say if a rest was added) and start writing without asking again. End with: "This takes a few minutes. You don't need to do anything until I send you the link."

Never invent quantities, times, steps, results or sources. Serve-with and variation ideas are the exception: write ordinary cooking suggestions as suggestions, never as something the author tried (4 bullets is fine), and list them under "Ideas I added".

## Step 3. Plan silently

1. **Categories:** `Recipes` plus 1 to 4 sub-categories by exact name from the template (section 4). `Quick and Easy` only if the whole time, rests included, is 30 minutes or less; `Air Fryer` if made in an air fryer; `Vegetarian` if no meat or fish.
2. **Tags:** 0 to 5 from `reference/tags.md`, spelled exactly as listed (the site rejects tags that do not exist). Pick the ones that describe the dish: main ingredient, cooking method, diet or occasion. Include any the editor named if they are in the list; if a named tag is not in the list, leave it out and say so under Please check. Prefer fewer, relevant tags over filling five. `[]` if none fit.
3. **Optional history H2:** only when the editor supplied the facts or a web search gave a named source. Never as filler.
4. **Internal links:** 5 to 12 from `reference/links.md`, never a URL that is not in it. Same category first, then close cousins. 1 to 3 in the serve-with and variations bullets, the rest in "More ... to try". Never link the post to itself.

## Step 4. Write `results/drafts/<slug>.json`

Follow the 16 blocks of the template, in order, using `references/block-markup.md` and `references/output-format.md`. Key rules:

- **Voice:** first person, warm, short sentences (about 14 words), contractions, bullets as fragments without a final period. Tips are rules ("Don't skip..."). About 3 exclamation marks in the post. No emoji. Avoid em dashes. Match the newest articles in `reference/articles/`.
- **Length:** 1,000 to 1,650 words before the recipe card, aim for 1,350, counting everything from the summary to "Before you go", image placeholders excluded.
- **Time in the text:** the total time (prep plus cook, rests included) in the summary and meta description.
- **Story:** 3 short paragraphs before the first heading. With test notes, build it only from them and write fewer paragraphs rather than invent. Without notes, write it as the recurring narrator from the recipe itself: small kitchen moments only. No invented failed attempts, counts, years, names, places, brands or health effects; never "I tested this". If the story did not come from the editor's notes, add under Please check: "The story at the top is written for you, not taken from a real cooking test. Please read it and change anything that isn't true for your kitchen."
- **Facts:** quantities, times and temperatures exactly as given. No added steps, preheat instructions, doneness temperatures or equipment. If the method and notes disagree, times do not add up, or something looks wrong, write the method as given and flag it under Please check.
- **Units:** US cups, tbsp, tsp first; tinned or weighed items as `200 g (7 oz)`; Australian name first with the US term in brackets (`capsicum (bell pepper)`); air fryer temperatures in °F with the time.
- **Storing:** only what the editor tested, plus general food safety that needs no source. No specific temperature or reheating time unless supplied. Say "don't freeze" where freezing does not work, "Freezing is untested" if untested. Never "I" in storage or variation lines. If none was given, list "storage not provided" under Still missing.
- **Health:** no medical or weight-loss claims.
- **FAQ:** 4 to 5 search-style questions, answers of 1 to 4 sentences tied to this recipe. Skip any that need a doneness temperature.
- **Photo spots:** an `[IMAGE: ...]` placeholder after the summary (featured image), after the ingredients heading and after each step paragraph, with alt text. Never claim photos exist. Call them "photo spots" to the editor.
- **Outside facts:** one named source at most ("According to Britannica, ..."). Only cite a page you actually read, with its exact URL. If you cannot check a fact, leave it out or write `[SOURCE NEEDED: claim]` for the editor.
- **Closer:** write only the "Before you go" paragraph; the reusable block supplies the social links and the "📋 RECIPE" heading.

## Step 5. Validate, then send

1. Run `npm run cirg:wp validate results/drafts/<slug>.json`. Fix every error it reports and re-run until it passes. Fix problems silently; report only what you could not fix. Also check by hand what the validator cannot: the keyphrase appears in the first sentence, the title, the meta description, the slug, the featured image alt and at least two H2s; no invented anecdote, quantity, time or source; spelling and units follow the style above.
2. Run `npm run cirg:wp create-draft results/drafts/<slug>.json`.
   - Slug already exists: offer question 1's variant title and a new slug.
   - Any other error: tell the editor in one sentence that the site needs the site admin's help, quote the error text, and stop. Do not retry with changed content.
   - A line saying the site is not ready for drafts (ability missing): "The website is not ready for automatic drafts yet. Please ask whoever manages the website to install the draft plugin, then try again." Stop; do not offer text to paste.

## Step 6. Tell the editor

In plain words, in this order:

> "Your draft of {recipe name} is ready. It is saved as a draft, so nothing is live on the site. Open it here: {edit link} (you need to be signed in to WordPress).
> What I set: {title, focus keyphrase, meta description, categories, times}."

If the result says the focus keyphrase was not set (it normally is not), add: "Yoast's focus keyphrase can't be set automatically. Type "{keyphrase}" into the Yoast SEO box under the editor." If the meta description was not set either, give that text too.

Then the lists that have items: **Please check** (recipe problems, the story note, a guessed cuisine, each warning from the result in one plain sentence), **Ideas I added**, **Still missing** (storage, nutrition, any `[SOURCE NEEDED]`). Do not show word or link counts. End with:

> "Your turn:
> 1. Each yellow line that starts with [IMAGE: is a photo spot and says what the photo should show. Add your photo there and delete the yellow line.
> 2. Read the whole draft and the Please check list above.
> 3. Check the recipe card (the box with the ingredients and steps) at the very bottom against your document.
> 4. When you are happy, press Publish at the top right. Nothing goes live until you do."

## Never

- Publish, schedule or change the status of a post, or change an existing post unless the editor names it and asks.
- Add an internal link that is not in `reference/links.md`, or a tag that is not in `reference/tags.md`.
- Copy sentences from the reference articles or use another site's recipe text.
- Ask for or read a secret.
