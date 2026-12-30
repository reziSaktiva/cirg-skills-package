---
name: cirg-copywriting
description: The house voice, kitchen story and SEO rules for Cook It Real Good articles, and the review each draft gets before the editor sees it. Use while cirg-create-recipe-draft or cirg-create-roundup-draft is writing or correcting an article.
---

# CIRG Copywriting

Runs inside the two draft skills, never on its own: they bring the inputs, own the draft file and talk to the editor. It covers drafts only. Asked to rewrite a published post, say it works on new drafts for now.

| File | Holds | Read it |
| --- | --- | --- |
| `references/voice.md` | Who is speaking, how a kitchen story is asked for and told, the tone | before asking for the story |
| `references/seo.md` | Where keywords go, title, description, categories, tags, links, alt text, FAQ | before planning the article |
| `reference/voice/` (working folder) | Five posts that show the voice | before writing |

## 1. Ask for the kitchen story

As in `voice.md`, "Asking". Done when `story_source` is `editor`, `answers` or `none`.

## 2. Write

The draft skill gives the structure and the recipe's facts; `voice.md` and `seo.md` give the wording. Before writing, note how the last posts in `reference/articles/` and the editor's newest drafts in `projects/*/draft/` open and how their stories run, then take a different way in. Write a recipe post generously: the owner turned down correct, bare drafts in favor of longer ones with a voice. Write a roundup short and easy to scan (`voice.md`, "Roundups").

## 3. Review, before the editor sees it

1. **Run the draft skill's `validate` command.** Fix every entry in `errors`.
2. **Trace.** Go through the article sentence by sentence. Each person, event, habit, result, amount, time and temperature comes from the recipe, the editor, or a page you read and named; replace one that does not. Jokes, reactions, sensory details and talk to the reader need no source (`voice.md`, "The narrator"): keep them.
3. **Swap test.** Praise that would fit any other recipe unchanged ("perfect for any occasion") gets a detail of this dish. A plain linking line may stay.
4. **Warmth.** Read it aloud as the editor talking to a friend. The opening has at least one line that makes you smile; in a recipe post, every section says something to the reader as well as listing facts. Where it reads like instructions or a fact sheet, write the person back in. In a roundup, check the other way too: cut a joke or an aside that slows down choosing.
5. **Run `validate` again.** Act on its `style` list once. What remains after that pass is allowed: style never holds a draft back, and the editor does not hear about it.

Done when `errors` is empty and every sentence has passed 2 to 4. Then show the draft as the draft skill says.

## After the editor has seen it

Approved words are the editor's. On a correction, change what they asked for and what it forces, and leave the rest as it stands, `style` list included. A new sentence still gets the trace.
