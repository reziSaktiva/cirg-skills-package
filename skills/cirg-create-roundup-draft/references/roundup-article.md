# Roundup article

The shape of the recent roundups on the site, and the file it is written to. Blocks (paragraph, heading, list, image placeholder, links, Yoast FAQ) use the exact patterns in `../cirg-create-recipe-draft/references/block-markup.md`; its reusable block and recipe card belong to recipe posts only.

## Shape, in order

| # | Part | What it holds |
| --- | --- | --- |
| 1 | Intro | 2 paragraphs of 2 sentences: the theme, what is in the list; the first sentence has the focus keyword. |
| 2 | Kitchen story | 2 to 4 short sentences, no heading, as in `cirg-copywriting`, `voice.md`, "Roundups"; with no story from the editor too. |
| 3 | Featured photo spot | `[IMAGE: ... ALT: <what the photo shows> SIZE: full]` placeholder. |
| 4 | H2 WHY YOU’LL LOVE THESE ... | A bulleted list of 5 reasons, each a label and one sentence, true of these recipes. |
| 5 | H2 "<N> ... RECIPES" | Then `[[RECIPE_LIST]]` alone on its line. The entries come from `items`; never write them in `content`. |
| 6 | H2 TIPS ... | 5 or 6 bullets, each a label and a short tip, that hold across the recipes. |
| 7 | H2 FAQS | The Yoast FAQ block, 2 to 5 questions, usually 4 or 5 (`cirg-copywriting`, `seo.md`). |
| 8 | H2 MORE ... | A list of links to other roundups from `reference/links.md` (category `Recipe Roundups`). |
| 9 | Closer | One paragraph asking which recipe they will try and to comment, then: "You can also follow me on FACEBOOK, INSTAGRAM and PINTEREST to keep up to date with more delicious recipes.", linking facebook.com/cookitrealgood/, instagram.com/cookitrealgood/ and pinterest.com.au/cookitrealgood. |

An extra topic section (for example "Pros and Cons of Nuts" before part 4, or storing or serving after part 6) is an H2 added only when the editor asks.

## The file

`projects/<roundup>/draft/roundup.json`. The List entries live in `items`, the post around them in `content` (WordPress block HTML).

```json
{
  "title": "2 Easy Salmon Recipes",
  "slug": "easy-salmon-recipes",
  "categories": [
    "Recipes",
    "Recipe Roundups",
    "Dinner"
  ],
  "tags": [],
  "seo": {
    "focus_keyphrase": "easy salmon recipes",
    "meta_description": "Try these easy salmon recipes for quick dinners, from crisp air fryer salmon to sticky miso fillets, all ready in under half an hour."
  },
  "related_keywords": [
    "salmon dinner ideas"
  ],
  "story_source": "editor",
  "items": [
    {
      "source": "internal",
      "recipeId": 18038,
      "name": "Salmon Air Fryer Recipe",
      "link": "https://www.cookitrealgood.com/salmon-air-fryer-recipe/",
      "summary": "Crisp outside and juicy inside, this salmon cooks in the air fryer. A Dijon mustard layer holds the spices.",
      "image": "https://wp.cookitrealgood.com/wp-content/uploads/salmon-air-fryer-recipe.jpg"
    },
    {
      "source": "internal",
      "recipeId": 17478,
      "name": "Miso Salmon Recipe",
      "link": "https://www.cookitrealgood.com/miso-salmon-recipe/",
      "summary": "A miso glaze turns sticky in the oven. Serve it over rice.",
      "image": "https://wp.cookitrealgood.com/wp-content/uploads/miso-salmon-recipe.jpg"
    }
  ],
  "content": "<!-- wp:paragraph -->\n<p>These 2 easy salmon recipes are both ready in under half an hour.</p>\n<!-- /wp:paragraph -->\n\n<!-- wp:heading -->\n<h2 class=\"wp-block-heading\">WHY YOU’LL LOVE THESE SALMON RECIPES</h2>\n<!-- /wp:heading -->\n\n<!-- wp:paragraph -->\n<p>Reasons.</p>\n<!-- /wp:paragraph -->\n\n<!-- wp:heading -->\n<h2 class=\"wp-block-heading\">2 EASY SALMON RECIPES</h2>\n<!-- /wp:heading -->\n\n[[RECIPE_LIST]]\n\n<!-- wp:heading -->\n<h2 class=\"wp-block-heading\">TIPS FOR COOKING SALMON</h2>\n<!-- /wp:heading -->\n\n<!-- wp:paragraph -->\n<p>Tips.</p>\n<!-- /wp:paragraph -->\n\n<!-- wp:heading -->\n<h2 class=\"wp-block-heading\">FAQS</h2>\n<!-- /wp:heading -->\n\n<!-- wp:yoast/faq-block {\"questions\":[{\"id\":\"faq-question-1795173187001\",\"question\":\"Q1?\",\"answer\":\"A1.\",\"jsonQuestion\":\"Q1?\",\"jsonAnswer\":\"A1.\",\"images\":[]},{\"id\":\"faq-question-1795173187002\",\"question\":\"Q2?\",\"answer\":\"A2.\",\"jsonQuestion\":\"Q2?\",\"jsonAnswer\":\"A2.\",\"images\":[]},{\"id\":\"faq-question-1795173187003\",\"question\":\"Q3?\",\"answer\":\"A3.\",\"jsonQuestion\":\"Q3?\",\"jsonAnswer\":\"A3.\",\"images\":[]},{\"id\":\"faq-question-1795173187004\",\"question\":\"Q4?\",\"answer\":\"A4.\",\"jsonQuestion\":\"Q4?\",\"jsonAnswer\":\"A4.\",\"images\":[]}]} -->\n<div class=\"schema-faq wp-block-yoast-faq-block\">...</div>\n<!-- /wp:yoast/faq-block -->\n\n<!-- wp:heading -->\n<h2 class=\"wp-block-heading\">MORE RECIPE COLLECTIONS</h2>\n<!-- /wp:heading -->\n\n<!-- wp:paragraph -->\n<p><a href=\"https://www.cookitrealgood.com/simple-fish-seafood-recipes/\" target=\"_blank\" rel=\"noreferrer noopener\">7 Simple Fish and Seafood Recipes</a></p>\n<!-- /wp:paragraph -->\n\n<!-- wp:paragraph -->\n<p>Which one will you try first?</p>\n<!-- /wp:paragraph -->",
  "please_check": [
    "Fewer than 5 recipes."
  ]
}
```

| Field | Value |
| --- | --- |
| `title` | Starts with the number of entries when it has one, and keeps the focus keyword's words. |
| `categories` | `Recipes`, `Recipe Roundups`, plus the meal or method categories that fit every entry. |
| `items` | In list order. `summary` is plain text, 2 to 3 sentences. |
| `items`, our recipe | `source: "internal"`, `recipeId`, `name`, `link` and `image` (the recipe's own photo) as `read` gives them. |
| `items`, another site | `source: "external"`, `name`, `link`, `credit` (the site's name, as `read` gives it), `summary`; `image` only for a photo the editor supplied (its path in `footage/<roundup>/`, never a link). No `recipeId`. |
| `story_source` | Where the kitchen story came from: `editor` (their finished text), `answers` (their answers or notes) or `none`. |
| `please_check` | Short plain sentences for the editor; `[]` when none. |

## The result file

Built from the JSON, never retyped from the chat: title; intro and story; each part as headings, paragraphs and lists with working links; at `[[RECIPE_LIST]]` a numbered list where each entry has its name, link, summary, "Photo: <image link or file path>" (left out without one) and a marked spot `[IMAGE: your own photo of <name>, optional]` (another site's recipe also names the source); then SEO title (`<title> - Cook it Real Good`), meta description, slug, focus and related keywords, categories, tags; then Please check.
