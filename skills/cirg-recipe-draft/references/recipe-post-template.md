# Recipe post template (learned from live posts)

Source: the 20 newest posts in category Recipes (id 4, roundups excluded),
published 2025-12-02 to 2026-11-25, read through the public REST API and the
WP Recipe Maker (WPRM) records. For current voice, read `reference/articles/`.
Numbers below are counts over those 20 posts. Roundups, non-recipe articles and
the other templates were not studied.

## 1. Voice and tone

- First person, one home cook talking to a friend. About 19 first-person words
  per post ("I", "my", "me"). Family shows up: kids, picky eaters, husband.
- With test notes only (without notes follow SKILL.md step 3, no failed first attempt), the intro story follows one arc: situation, first attempt goes wrong, a few
  rounds of testing, now it is a family favourite. The failure is concrete
  (gummy rice, sauce thick enough to hold a spoon).
- Plain, warm, short. Average sentence 14 words. Contractions everywhere.
  Bullets are fragments with no final period.
- Tips are phrased as rules from experience: "Don't skip...", "Always...",
  "A few things I've learned from making this more times than I can count".
- Exclamation marks: about 3 per post, mostly in bullets. Emoji: almost none
  (a few older posts, such as chicken casserole, have a joke emoji and "lol"; the Jul-Nov 2026 posts dropped it).
- Em dashes are rare. Use a comma, a full stop or a hyphen.
- "Restaurant-quality", "better than takeout", "comfort food" are the stock
  benefit phrases. Titles and meta use "easy" a lot.
- Two eras. Jul-Nov 2026 posts are cleaner and add a history or "best X for this
  recipe" section. Older posts (Dec 2025-Mar 2026) are chattier. Match the newer era.

## 2. Structure (in order)

| # | Block | Notes |
| - | ----- | ----- |
| 1 | Summary paragraph | 3-4 sentences, starts with the keyphrase ("This X recipe..."), names key ingredients, the time and the occasion. Italic in the newest post. |
| 2 | `<!--more-->` | Excerpt cut. |
| 3 | Featured image | Alt text = the keyphrase. |
| 4 | Personal story | 3 short paragraphs, no heading. |
| 5 | H2 WHY THIS X... | One short paragraph (often with one cited fact) plus 6-7 benefit bullets. Older posts title it "WHY I LOVE THIS RECIPE". |
| 6 | Optional H2 | History ("The sweet history behind...") or a pick-the-right-ingredient section. Present in about half of the 20. |
| 7 | H2 INGREDIENTS | Ingredient photo, then a list. Grouped under plain labels ("Dressing:", "Salad:") when there are components. |
| 8 | H2 HOW TO MAKE X | One short paragraph per step, each followed by a step photo. 4-18 images per post in total, typically 10-15. |
| 9 | H2 TIPS | 6 bullets. |
| 10 | H2 WHAT TO SERVE / HOW TO SERVE | 6 bullets, internal links on side dishes. |
| 11 | H2 VARIATIONS or SUBSTITUTIONS | 6-7 bullets. |
| 12 | H2 STORING (AND REHEATING) | Fridge days, freezer yes or no, reheating (only what the editor gave, see SKILL.md step 3, Storing). Sub-labels "In the fridge:", "Freezing:", "Reheating:" in older posts. |
| 13 | H2 FAQs | Yoast FAQ block, 3-7 questions, typically 4-5, search-style questions ("How to...?", "What is...?"). Answers 1-4 sentences and tie back to this recipe. |
| 14 | H3 MORE X RECIPES TO TRY | Bulleted list of 5-16 internal links. |
| 15 | Closer | One paragraph asking for a comment and a star rating. A reusable block (id 12492) follows and supplies the social-links line and the "📋 RECIPE" heading (inferred from the rendered page; see `block-markup.md`). |
| 16 | Recipe card | The WP Recipe Maker block, the last block of the post. |

H2s are ALL CAPS in most posts (3 of 20 use Title Case, all from Jul-Aug 2026).
Length before the card: 1,000-1,650 words, typical 1,350.

Closer text the skill writes (newest version):

> Before you go, I'd love to hear how your {Recipe Name} turned out! Leave a
> comment below and give it a star rating.

The reusable block after it shows, on the live page: "You can also follow me on
FACEBOOK, INSTAGRAM and PINTEREST to keep up to date with more delicious
recipes." Social URLs: facebook.com/cookitrealgood/, instagram.com/cookitrealgood/,
pinterest.com.au/cookitrealgood. Air fryer posts may also invite readers to the
Facebook group "Air Fryer Fun" (facebook.com/groups/airfryerfun/).

## 3. Domain knowledge and internal facts

- Site: Cook It Real Good, a home-cooking recipe blog with an Australian base
  and a mostly US audience. Body copy uses US spelling ("flavor"). Titles and
  some headings use AU or UK spelling ("Savoury", "Favourite", "Appetisers").
- Measurements: US cups, tbsp and tsp first. Metric and imperial for tinned or
  weighed items in the form `200 g (7 oz)`. AU term first with the US term in
  brackets: `capsicum (bell pepper)`, `coriander (cilantro)`.
- Air fryer temperatures are given in °F with the time ("400°F for 8-10 minutes").
- Storage statements follow the dish: cooked rice dishes 3 days in the fridge,
  casseroles 3-4 days, freezer up to 3 months where it works, and an explicit
  "skip the freezer" where it does not.
- Food safety is stated where it matters (cool rice and refrigerate within 2
  hours, raw egg in egg nog).
- One authority source per post for a history or food fact, in the form
  "According to {Source}, ...". Seen: Britannica, Healthline, MasterClass, The
  Guardian, Washington Post, CBS News, Finedininglovers, NIH.
- Recurring fixes the author repeats across posts: day-old rice for fried rice
  and rice pudding, freshly grated Parmesan for alfredo, pat shrimp and fish
  dry, keep air fryer fillets spaced apart, let ganache chill.

## 4. SEO pattern

| Field | Pattern |
| ----- | ------- |
| Focus keyphrase (Yoast) | The recipe name in lower case ("rice salad"). Same as the first WPRM keyword. |
| SEO title | Yoast default `%%title%% %%sep%% %%sitename%%`, so "{Post title} - Cook it Real Good". Post title is the recipe name, sometimes with one qualifier ("Easy", "Homemade", "Savoury"). The title before the suffix runs 14-51 characters. One post (hash brown in air fryer) sets a custom longer title. |
| Meta description | 112-140 characters on live posts; the skill aims for 120-140. Shape: "Make {keyphrase} in {time} with {3-4 key ingredients}. {Benefit or occasion}." Also stored as the WPRM summary. |
| Slug | The keyphrase, hyphenated. 5 of 20 end in `-recipe`, when the keyphrase itself contains "recipe". |
| Categories | Always `Recipes` (id 4) plus 1-4 sub-categories, by exact site name. Meal: `Dinner`, `Lunch`, `Breakfast`, `Dessert`, `Side Dishes`, `Snacks`, `Appetisers`, `Salads`, `Soups`, `Smoothies`, `Sauces and Condiments`, `Beverage`. Other: `Quick and Easy` (177 posts), `Air Fryer`, `Vegetarian`, `Vegan`, `Baking Recipes`, `Christmas`, `Fall Recipes`, `Whole30`, `Greek`, `Aussie Recipes`, `Banana Recipes`, `Two Ingredient Dough`. `Recipe Roundups` is for list posts only. If the name you need is not in this list, use only `Recipes` and the meal-type category. |
| Tags | 0-5, chosen only from `reference/tags.md` (the newest posts have 0-3). |
| Internal links | 5-21 per post, median about 10. Mostly the "More..." list, plus the serve-with and variations bullets. Same-category posts. Older posts use relative paths (`/slug/`); the newest post uses absolute `https://www.cookitrealgood.com/slug/` with `target="_blank"`, so new posts use absolute links. |
| External links | 1 per post, `target="_blank"`, `rel="noreferrer noopener nofollow"`. |
| Images | Featured alt = keyphrase. Ingredient image alt = "ingredients for {recipe}". Step images alt = what the step shows. |
| FAQ | Yoast FAQ block, which gives FAQPage schema. |
| Recipe card (WPRM) | Name, summary (the meta description), servings with unit, prep and cook time, course, cuisine, up to 4 keywords (first is the keyphrase), ingredient groups, steps, notes (the tips bullets), nutrition (only when the editor gave values). No equipment list. |

Yoast scores on all sampled posts: SEO good, readability good, inclusive
language good.

## 5. Guardrails

Inferred from the posts. Mark each one as agreed or changed with the owner.

1. Stay on the recipe the editor supplied. Never change quantities, times or
   temperatures, and never add ingredients to the card that the editor did not
   give.
2. Facts that are not the editor's own (history, health, a specific food-safety
   temperature or time) need a named authority source. If none is known, leave
   the claim out. Plain general advice (cool and refrigerate promptly) needs no
   source.
3. No medical or weight-loss claims. Soft wording only ("packed with fiber").
4. Storage and freezing advice must fit the dish, and say "don't freeze" when
   that is the right answer.
5. Keep dual units and the AU-then-US ingredient names.
6. Internal links only to posts that exist. Check each slug against the site.
7. The story comes from the editor's test notes when they are given. When not,
   it is written as the site's recurring narrator (daughter, son, husband), only
   from the recipe's own steps and ingredients, with no invented failures, counts,
   names, places, brands or health effects, and it is flagged for the editor to
   check. Never claim a test that was not reported.
8. Draft status only. Nothing is published by the skill.

## 6. Body versus recipe card

The post body and the card are written separately. The body lists ingredients
with dual units (`200 g (7 oz)`) and has one paragraph and one photo per step
(8-15 steps). The card uses unit words (`cup`, `tbsp`, `grams`) and a shorter
method (3-15 steps). The card's notes repeat the post's tips bullets.
