# What to send for a recipe draft

Send the finished, tested recipe as a document in this layout. The agent reads it exactly as written: it never changes quantities, times or steps.

## Template

```
# **Recipe Name (3 Servings)**

Nov 7, 2026

| Group | Ingredient |
| :---- | :---- |
| Beef | 150 g (5⅓ oz) beef rump or flank |
| Sauce | 1½ tbsp light soy sauce (not dark) |
| To serve | Steamed white rice |

## **Instructions**

1. First step.
2. Second step.
```

- **Title:** the recipe name, with the servings in brackets.
- **Date:** ignored.
- **Ingredients:** one row per ingredient. Each group name (Beef, Sauce, To serve) becomes one ingredient group in the recipe card. Keep the quantity and the unit on every line.
- **Instructions:** numbered, one action per step. Say how long a step takes ("cook for about 2 minutes") so the agent can check the times.

A complete example is in the skill: `skills/cirg-create-recipe-draft/references/example-input.md` (the beef stir-fry).

## Also tell the agent in the message

| Item | Needed? |
| --- | --- |
| Prep time and cook time in minutes | Yes. If you skip them, the agent suggests figures and flags them for you to check. |
| Focus keyword | Yes. Put it in the message or in the recipe document. If it is in neither, the agent looks it up in the Notion keywords table, and only then asks you. |
| Related keywords | Yes. Same places, same order. The agent uses them in headings, the FAQ and the text, never in the title or web address. |
| Your own cooking experience (what happened in your kitchen, who ate it, what you would change) | Optional. Only you can tell this part, so the agent asks three quick questions if you did not send it. Skip them and the article simply starts with the recipe: the agent never makes up a story, a family or a guest. |
| Links you want | Optional: internal links to our own posts and external links to pages you trust. If you give none, the agent suggests some in the draft for you to accept or swap. |
| Cuisine, storage results, swaps, serving ideas, a source for a history fact | Optional |
| Tags you want | Optional. Only tags that already exist on the site can be used. |

## Before you send it

- Quantities and units are on every line, and a step that says "divided" is used more than once.
- Every ingredient is used in a step, and every step says where each ingredient goes.
- The times you typed match the heat times in the steps.
