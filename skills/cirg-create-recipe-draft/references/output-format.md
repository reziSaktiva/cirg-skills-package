# Output format

You write one file, `projects/<recipe>/draft/draft.json` (`<recipe>` is the focus keyword in lowercase with hyphens, not necessarily the post `slug`). `npm run cirg:wp validate` checks it and `npm run cirg:wp create-draft` sends it. The editor never sees the JSON; they see the message from SKILL.md Step 9.

```json
{
  "title": "Beef Stir Fry",
  "slug": "beef-stir-fry",
  "content": "<!-- wp:paragraph -->...[[RECIPE_CARD]]",
  "categories": ["Recipes", "Dinner"],
  "tags": [],
  "story_source": "answers",
  "recipe": {
    "name": "Beef Stir-Fry",
    "summary": "same text as the meta description",
    "servings": 3,
    "servings_unit": "servings",
    "prep_time": 15,
    "cook_time": 10,
    "total_time": 25,
    "ingredients": [{ "name": "Beef", "items": [{ "amount": "1", "unit": "lb", "name": "flank steak", "notes": "(450 g)" }] }],
    "instructions": [{ "steps": ["Slice the beef.", "Heat the pan."] }],
    "notes": "Tips from the post as short sentences.",
    "course": ["Dinner"],
    "cuisine": ["Chinese-American"],
    "keywords": ["beef stir fry"]
  },
  "seo": { "focus_keyphrase": "beef stir fry", "meta_description": "120 to 140 characters." }
}
```

## Fields

| Field | Value |
| --- | --- |
| title | the recipe name with hyphens turned into spaces (same words as the keyphrase), at most one qualifier ("Easy", "Homemade") |
| slug | keyphrase, hyphenated |
| categories | `Recipes` plus sub-categories, by exact names (`cirg-copywriting`, `seo.md`) |
| tags | 0 to 5 names from `reference/tags.md`, exactly as listed; otherwise `[]` |
| story_source | where the kitchen story came from: `editor` (their finished text), `answers` (their answers or notes) or `none` |
| seo.focus_keyphrase | lower case recipe name |
| seo.meta_description | 120 to 140 characters, as in `seo.md` |
| SEO title | not sent; the site default `{title} - Cook it Real Good` is used |
| Photo alt text | what the photo shows (in the `[IMAGE: ...]` placeholder) |
| recipe.summary | same as the meta description |
| recipe.servings / servings_unit | number and unit ("4" and "servings", "12" and "eggs") |
| recipe.prep_time, cook_time, total_time | whole minutes; total = prep + cook, rests included if counted |
| recipe.course | from the existing list (Dinner, Lunch, Dessert, Side Dishes, Snacks, ...) |
| recipe.cuisine | one word ("American", "Italian-American") |
| recipe.keywords | the focus keyphrase first, then the approved related keywords, at most 4 in total |
| recipe.ingredients | grouped, one line each: amount, unit (`cup`, `tbsp`, `tsp`, `g`), name, notes; a second unit such as (1½ lb) goes in notes |
| recipe.instructions | a short version of the method, one step per action |
| recipe.notes | the tips bullets as short sentences |
| nutrition | leave it out unless the editor gave values; never send "not provided" |

## content (WordPress block HTML)

Write it with the exact patterns in `block-markup.md`, in the block order given there.

- Headings are ALL CAPS H2s. "MORE ... TO TRY" is an H3.
- Image placeholders use the `<mark>[IMAGE: ... ALT: ... SIZE: ...]</mark>` paragraph. Never write an `<img>` tag.
- Internal links are absolute `https://www.cookitrealgood.com/slug/` with `target="_blank" rel="noreferrer noopener"`, and must appear in `reference/links.md`.
- The one outside source uses `rel="noreferrer noopener nofollow"`.
- The FAQ is the Yoast FAQ block with unique question ids.
- End with the "Before you go" paragraph, `<!-- wp:block {"ref":12492} /-->` and the token `[[RECIPE_CARD]]` on its own line, once. Never write the social paragraph or the "📋 RECIPE" heading: the reusable block supplies them.

## Not stored by the site

The site's Yoast ability has no focus keyphrase field. `create-draft` sets the meta description and prints the keyphrase for the editor to type into the Yoast box; pass that on in the final message.
