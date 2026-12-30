# Recipe post template (learned from live posts)

Source: the 20 newest posts in category Recipes (id 4, roundups excluded),
published 2025-12-02 to 2026-11-25, read through the public REST API and the
WP Recipe Maker (WPRM) records. Voice and SEO rules are in the `cirg-copywriting` skill.
Numbers below are counts over those 20 posts. Roundups, non-recipe articles and
the other templates were not studied.

## 1. Structure (in order)

The counts are what a post usually has. Go under one when the next bullet would repeat another or need an invented fact.

| # | Block | Notes |
| - | ----- | ----- |
| 1 | Summary paragraph | 2-4 sentences, the focus keyword in the first one, with what it tastes like, the key ingredients, the time and, unless it is "all year", the occasion. Open it differently from the recent posts. Italic in the newest post. |
| 2 | `<!--more-->` | Excerpt cut. |
| 3 | Featured image | Alt text says what the photo shows. |
| 4 | Kitchen story | 3 short paragraphs, no heading, as in `cirg-copywriting`, `voice.md`; with no story from the editor too. |
| 5 | H2 WHY THIS X... | One short paragraph (often with one cited fact) plus 5-7 benefit bullets. Older posts title it "WHY I LOVE THIS RECIPE". |
| 6 | Optional H2 | History ("The sweet history behind...") or a pick-the-right-ingredient section. Present in about half of the 20. |
| 7 | H2 INGREDIENTS | Ingredient photo, then a list. Grouped under plain labels ("Dressing:", "Salad:") when there are components. |
| 8 | H2 HOW TO MAKE X | One short paragraph per step, each followed by a step photo. 4-18 images per post in total, typically 10-15. |
| 9 | H2 TIPS | A line to the reader, then 5-6 bullets. |
| 10 | H2 WHAT TO SERVE / HOW TO SERVE | A line on what suits it, then 5-6 bullets, internal links on side dishes. |
| 11 | H2 VARIATIONS or SUBSTITUTIONS | A line, then 5-6 bullets. |
| 12 | H2 STORING (AND REHEATING) | Fridge days, freezer yes or no, reheating (only what the editor gave, see SKILL.md Step 5, Storing). Sub-labels "In the fridge:", "Freezing:", "Reheating:" in older posts. |
| 13 | H2 FAQs | Yoast FAQ block, 2-5 questions (`cirg-copywriting`, `seo.md`). |
| 14 | H3 MORE X RECIPES TO TRY | Bulleted list of 5-16 internal links. |
| 15 | Closer | One paragraph asking for a comment and a star rating. A reusable block (id 12492) follows and supplies the social-links line and the "📋 RECIPE" heading (inferred from the rendered page; see `block-markup.md`). |
| 16 | Recipe card | The WP Recipe Maker block, the last block of the post. |

H2s are ALL CAPS in most posts (3 of 20 use Title Case, all from Jul-Aug 2026).
Length before the card: usually 1,000-1,300 words, at most 1,650.

Closer text the skill writes (newest version):

> Before you go, I'd love to hear how your {dish} turned out! Leave a
> comment below and give it a star rating.

`{dish}` is what you would call it out loud: "air fryer hash browns", not the title "Hash Brown in Air Fryer".

The reusable block after it shows, on the live page: "You can also follow me on
FACEBOOK, INSTAGRAM and PINTEREST to keep up to date with more delicious
recipes." Social URLs: facebook.com/cookitrealgood/, instagram.com/cookitrealgood/,
pinterest.com.au/cookitrealgood. Air fryer posts may also invite readers to the
Facebook group "Air Fryer Fun" (facebook.com/groups/airfryerfun/).

## 2. Domain knowledge and internal facts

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

## 3. Guardrails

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
7. People, events, results and opinions come from the editor. Never claim a test
   that was not reported.
8. Draft status only. Nothing is published by the skill.

## 4. Body versus recipe card

The post body and the card are written separately. The body lists ingredients
with dual units (`200 g (7 oz)`) and has one paragraph and one photo per step
(8-15 steps). The card uses unit words (`cup`, `tbsp`, `grams`) and a shorter
method (3-15 steps). The card's notes repeat the post's tips bullets.
