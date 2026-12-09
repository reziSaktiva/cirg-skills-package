# Block markup of a live recipe post

Copied from the code editor of the published post "Rice Salad" (post 24252),
pasted by the owner on 2026-12-01. These are the exact stored patterns. Use
them as written; change only the text, the numbers and the ids.

Facts that differ from what the rendered page suggests:

- The "Before you go" paragraph is followed by a **reusable block**,
  `<!-- wp:block {"ref":12492} /-->`. The rendered page shows the social-links
  paragraph and the "📋 RECIPE" heading right after it, and neither is in the
  stored post, so the reusable block almost certainly holds them. This is an
  inference: its content cannot be read without a login. Never write the social
  paragraph or the "📋 RECIPE" heading yourself.
- The recipe card is a WP Recipe Maker block that points at a recipe by id. It is
  the very last block.
- Links in the "More ... to try" list are absolute
  (`https://www.cookitrealgood.com/slug/`) with `target="_blank"` and
  `rel="noreferrer noopener"` (no nofollow). The cited outside source uses
  `rel="noreferrer noopener nofollow"`.
- The summary paragraph at the top is in `<em>`.

## Blocks

Paragraph:

```html
<!-- wp:paragraph -->
<p>Text.</p>
<!-- /wp:paragraph -->
```

Summary paragraph (first block) and the excerpt cut:

```html
<!-- wp:paragraph -->
<p><em>Summary text.</em></p>
<!-- /wp:paragraph -->

<!-- wp:more -->
<!--more-->
<!-- /wp:more -->
```

H2 and H3 (H2 text is ALL CAPS; the apostrophe in "YOU'LL" is a curly ’):

```html
<!-- wp:heading -->
<h2 class="wp-block-heading">WHAT YOU’LL NEED FOR THIS RECIPE</h2>
<!-- /wp:heading -->

<!-- wp:heading {"level":3} -->
<h3 class="wp-block-heading">MORE DELICIOUS SALADS TO TRY</h3>
<!-- /wp:heading -->
```

List (each item is its own block):

```html
<!-- wp:list -->
<ul class="wp-block-list"><!-- wp:list-item -->
<li>First item</li>
<!-- /wp:list-item -->

<!-- wp:list-item -->
<li>Second item</li>
<!-- /wp:list-item --></ul>
<!-- /wp:list -->
```

Ingredient group label (a bold paragraph, then a list):

```html
<!-- wp:paragraph -->
<p><strong>Dressing:</strong></p>
<!-- /wp:paragraph -->
```

Image (real photos only; a draft made by the skill has no photos yet, so it uses
the placeholder below instead). Sizes seen: `full` for the featured and the
ingredient photos, `large` for step photos.

```html
<!-- wp:image {"id":24350,"sizeSlug":"full","linkDestination":"none"} -->
<figure class="wp-block-image size-full"><img src="URL" alt="alt text" class="wp-image-24350"/></figure>
<!-- /wp:image -->
```

Image placeholder (what the skill writes; visible and easy to find):

```html
<!-- wp:paragraph -->
<p><mark>[IMAGE: what the photo shows. ALT: alt text. SIZE: full or large]</mark></p>
<!-- /wp:paragraph -->
```

Internal link in the "More" list:

```html
<li><a href="https://www.cookitrealgood.com/apple-salad/" target="_blank" rel="noreferrer noopener">Apple Salad</a></li>
```

Outside source:

```html
<a href="URL" target="_blank" rel="noreferrer noopener nofollow">According to Source</a>
```

Yoast FAQ block. Each question has an id of the form `faq-question-` plus a
13-digit number (a millisecond timestamp, unique per question). The block
comment holds the data and the HTML repeats it. Escape double quotes in the
JSON strings; `question` and `jsonQuestion` are the same text, as are `answer`
and `jsonAnswer`.

```html
<!-- wp:yoast/faq-block {"questions":[{"id":"faq-question-1795173187026","question":"Q1?","answer":"A1.","jsonQuestion":"Q1?","jsonAnswer":"A1.","images":[]},{"id":"faq-question-1795173208126","question":"Q2?","answer":"A2.","jsonQuestion":"Q2?","jsonAnswer":"A2.","images":[]}]} -->
<div class="schema-faq wp-block-yoast-faq-block"><div class="schema-faq-section" id="faq-question-1795173187026"><strong class="schema-faq-question">Q1?</strong> <p class="schema-faq-answer">A1.</p> </div> <div class="schema-faq-section" id="faq-question-1795173208126"><strong class="schema-faq-question">Q2?</strong> <p class="schema-faq-answer">A2.</p> </div> </div>
<!-- /wp:yoast/faq-block -->
```

Closer, reusable block, recipe card (the last three blocks of every post):

```html
<!-- wp:paragraph -->
<p>Before you go, I'd love to hear how your Rice Salad turned out! Leave a comment below and give it a star rating.</p>
<!-- /wp:paragraph -->

<!-- wp:block {"ref":12492} /-->

<!-- wp:wp-recipe-maker/recipe {"id":24258,"updated":1795602955158} -->
[wprm-recipe id="24258"]
<!-- /wp:wp-recipe-maker/recipe -->
```

`id` is the WP Recipe Maker recipe id (not the post id). `updated` is a
millisecond timestamp. A new recipe has to exist before the block can point at
it, which is why the ability that creates the draft also creates the recipe.

## Order of blocks in a post

1. Summary paragraph (`<em>`), then `wp:more`.
2. Featured image, then the 3 story paragraphs.
3. H2 sections with paragraphs, lists and step images, in the order of
   `recipe-post-template.md` § 2.
4. H2 `FAQs`, then the Yoast FAQ block.
5. H3 "MORE ... TO TRY" and its list.
6. "Before you go" paragraph, the reusable block, the recipe card block.
