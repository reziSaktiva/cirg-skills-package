# Copywriting and SEO skills for recipe and roundup drafts: research notes

Accessed: 2026-12-29 (all web sources). Scope: what would make our own copywriting and SEO skills good, before we build them. Nothing was built or changed.

How to read the labels:

- **Sourced**: stated by the linked page or the linked file in this repo.
- **Measured**: counted by me on the live posts (method at the end).
- **Inference**: my own conclusion. Not proven.

## Summary in plain English

1. **The drafts sound alike mainly because our examples and rules teach one story.** In 9 of the 15 newest recipe posts I read, the story is the same: the first try goes wrong, I fix it, now everyone loves it. In 11 older posts (2018 to 2022) it appears 0 times.
2. **The words repeat too.** "More times than I can count" (or nearly the same words) is in 8 of those 15 posts. Our template quotes that phrase as an example to follow.
3. **"Write it for me" is the biggest risk.** It writes about a daughter, a son and a husband as if it really happened. The same kind of family appears under three different author names. Google calls false author information deception. Readers could feel misled too.
4. **The outside skills are useful for editing, not for our whole job.** They are made mostly for company sales pages. We should borrow a few ideas and write our own rules.
5. **SEO is already mostly covered.** The gaps are small: numbers that do not match, keywords forced into headings, and old ideas about FAQ. One website problem is outside the skills: roundup pages do not send Google the recipe-list data it needs for a recipe carousel.

### Recommendation

Build **one new skill, `cirg-copywriting`**, with two short rule files inside: `voice.md` (how we write) and `seo.md` (how we help search). The recipe and roundup skills read these files before they write, then do one review pass before the editor sees the draft. The editor can also use the skill alone: "make this draft sound more natural".

Do three things with it:

- **Move** the voice and SEO rules out of the recipe skill, so each rule lives in one place.
- **Replace "Write it for me"** with three quick questions to the editor, who really cooked the dish. If they skip them, write kitchen notes with no invented family events.
- **Let code check what can be counted** (repeated phrases, wrong numbers, missing keywords). Let the agent and the editor judge the rest.

Do not install the outside skills for editors.

## What I looked at

| Source | Version |
| --- | --- |
| [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills/tree/47035bbd89c1b472dc54c011189d234d68e9c234) (copywriting, copy-editing, seo-audit, ai-seo, schema read; content-strategy skimmed by headings) | commit `47035bb`, MIT |
| [blader/humanizer](https://github.com/blader/humanizer/tree/897c4c2d4ba6af94e842382c0a1df9fea419e121) | 5.0.2, commit `897c4c2`, MIT |
| [hardikpandya/stop-slop](https://github.com/hardikpandya/stop-slop), [farrashaykar/not-just-x](https://github.com/farrashaykar/not-just-x) | read in part, both MIT |
| Google Search Central | each page's "Last updated" date is given below |
| [Google Search Quality Rater Guidelines](https://guidelines.raterhub.com/searchqualityevaluatorguidelines.pdf) | December 10, 2026 |
| Yoast and WP Recipe Maker help pages | undated |
| Live site, public WordPress API | 15 recipe posts (Jan to Nov 2026), 11 older recipe posts (2018, 2021 and 2022), 5 new and 2 old roundups |

## Q1. What the copywriting skills do well, and what conflicts with us

### Worth borrowing

| Idea | Source | Why it helps a recipe blog (inference) |
| --- | --- | --- |
| Look for paragraphs that make the same move in the same order, even with different words | [humanizer, How to edit and §7](https://github.com/blader/humanizer/blob/897c4c2d4ba6af94e842382c0a1df9fea419e121/SKILL.md) | This is exactly our problem. A list of banned words would miss it. |
| Decide first: empty page, real voice, or one small fix. Change only what is asked | [copywriting, Diagnose](https://github.com/coreyhaines31/marketingskills/blob/47035bbd89c1b472dc54c011189d234d68e9c234/skills/copywriting/SKILL.md) | Protects a story the editor wrote. |
| Leave good writing alone; check each change is better, not only different | both skills | Stops over-editing. |
| Swap test: could a competitor use this sentence unchanged? | [copywriting](https://github.com/coreyhaines31/marketingskills/blob/47035bbd89c1b472dc54c011189d234d68e9c234/skills/copywriting/SKILL.md) | For us: could this sentence sit in any other recipe? |
| Uneven detail: say more where you know more | [ai-tells, Build a Writer](https://github.com/coreyhaines31/marketingskills/blob/47035bbd89c1b472dc54c011189d234d68e9c234/skills/copywriting/references/ai-tells.md) | Our sections all have about the same number of bullets. |
| Never invent experience: opinions can be shaped, anecdotes cannot | same file | Supports our no-invented-facts rule, and is stricter than our "Write it for me". |
| Compare the final text with the original facts | humanizer | Protects quantities, times and temperatures. |

### Conflicts

| Outside rule | Our position |
| --- | --- |
| humanizer lets the agent add a fact it "know[s] to be true" that is not in the draft | Conflicts with our source rule (`skills/cirg-create-recipe-draft/SKILL.md:111`). Do not copy. |
| copy-editing Sweep 6 asks for more emotion and "micro-stories" ([source](https://github.com/coreyhaines31/marketingskills/blob/47035bbd89c1b472dc54c011189d234d68e9c234/skills/copy-editing/SKILL.md)) | Pushes toward invented stories. |
| Remove all exclamation points (copywriting); remove all adverbs and em dashes (stop-slop) | Too cold for us. The site is warm, and older posts use 2 to 11 exclamation marks (measured). |
| Sales page structure, buttons, objections, customer proof | Not for recipes. |
| Bullets with `Short name: sentence` are a machine habit (ai-tells, humanizer §19) | Our roundup format requires exactly this (`skills/cirg-create-roundup-draft/references/roundup-article.md:12`). See Q3. |

### Limits of "AI detector" ideas

not-just-x publishes its own test: at a setting that wrongly flags 6.3% of human texts, it catches only 50.8% of machine texts ([evidence.md](https://github.com/farrashaykar/not-just-x/blob/main/docs/evidence.md)). That is the project's own measurement, not an independent one. **Inference:** never use a detector score as our goal. Use the goal "true, specific, and not like our last ten posts".

### Licence

All four projects are MIT. If we copy a substantial part of the text, we must keep their copyright line and licence text with it: Corey Haines 2025, Siqi Chen 2025, Hardik Pandya 2025, Farras Haykar 2026 (from each LICENSE file). Ideas written in our own words do not need this, but a credit line is polite. Safest: write our own text and list the sources at the bottom of the file.

## Q2. What the SEO sources say compared with our rules

### Already good

| Topic | Google or tool | Ours |
| --- | --- | --- |
| Title | Descriptive, short, no repeated words, short brand at the end ([title links](https://developers.google.com/search/docs/appearance/title-link), 2025-12-10) | Recipe name plus site name (`recipe-post-template.md:89`) |
| Meta description | No length limit, but cut to fit the screen; unique per page ([snippets](https://developers.google.com/search/docs/appearance/snippet), 2026-04-20). Yoast is green at 120 to 156 characters ([Yoast](https://yoast.com/meta-descriptions/)) | 120 to 140, checked by code (`src/wp/validate.mjs:34-36`). Keep it. marketingskills says 150 to 160: ignore. |
| Recipe data | `name` and `image` required; description, times, ingredients and steps recommended ([Recipe](https://developers.google.com/search/docs/appearance/structured-data/recipe), 2026-09-08) | The recipe card supplies them. The card summary becomes the description ([WPRM](https://help.bootstrapped.ventures/docs/wp-recipe-maker/recipe-metadata-for-seo/)). |
| Internal links | Descriptive link text, in context; no ideal number ([links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable), 2025-12-10) | Links only from the real list, checked by code |
| Fact checking | "Critical" to check AI text by hand, also titles, descriptions and alt text ([gen AI guidance](https://developers.google.com/search/docs/fundamentals/using-gen-ai-content), 2026-12-01) | The editor approves every part |

### Missing or wrong

1. **FAQ no longer gives a special Google result.** Google stopped showing FAQ rich results on May 7, 2026 and removed the documentation in June ([updates](https://developers.google.com/search/updates), 2026-12-11). Our template still lists FAQPage schema as part of the SEO pattern (`recipe-post-template.md:97`), and code requires 4 to 5 questions in roundups (`src/roundup/validate.mjs:22-24`). FAQ can still help readers. **Inference:** keep it, but allow fewer questions and only useful ones. Live posts have questions such as "What is the Jennifer Aniston salad?" (rice salad) and "What is the 1234 cake rule?" (fudge cake).
2. **Word count.** We ask for 1,000 to 1,650 words (`SKILL.md:103`). Google says it has no preferred word count ([helpful content](https://developers.google.com/search/docs/fundamentals/creating-helpful-content), 2026-10-05). The rater guidelines name recipe pages when they warn about filler placed above the useful content (section 5.2.2). **Inference:** make the range a ceiling, not a target.
3. **Keywords forced into headings.** Each related keyword "in at least one H2 or H3, or in a FAQ question" (`keyword-usage.md:23`). Google says its systems understand synonyms, so you need not capture every variation ([AI features](https://developers.google.com/search/docs/appearance/ai-features), 2026-12-02). In the 12 newest recipe posts, the dish name is in 4 to 7 of the 8 to 11 H2 headings (measured).
4. **Featured image alt text is only the keyphrase** (`recipe-post-template.md:96`). Google's best example describes the picture ([images](https://developers.google.com/search/docs/appearance/google-images), 2026-03-02). Better: "Bowl of rice salad with black beans, corn and tomatoes".
5. **Numbers that disagree.** "18 Healthy Side Dishes" says 16 in its intro, list heading and description, but lists 18. "7 Simple Fish and Seafood Recipes" says 8 in its description (measured). Our code compares only the title with the list (`src/roundup/validate.mjs:103-104`).
6. **Nothing asks "what is new here?"** Google asks for original information and a unique point of view, not "commodity" content (AI features page). The rater guidelines' example of a Highest quality recipe page is a blogger who documented extensive experiments with one cookie recipe. **Inference:** one true detail from the editor's kitchen is worth more than any wording rule.

No action needed: llms.txt, special AI markup and splitting text into small pieces. Google says it does not use or need them (AI features page). So most of the `ai-seo` skill is not useful for us.

### Website problem, not a skill problem

- **Roundups:** Google needs `ItemList` data for a recipe carousel ([carousel](https://developers.google.com/search/docs/appearance/structured-data/carousel), 2026-09-08). WP Recipe Maker says it adds this automatically ([vendor page](https://bootstrapped.ventures/roundup-post/)). On two live roundups opened in a browser, it was **not on the page** (measured). **Inference:** the separate website front end drops it.
- **Recipes:** `Recipe` data is present in the browser on the two posts I opened, but not in the first HTML the server sends. Google can read data added by JavaScript, so this may be fine. Check it with Google's Rich Results Test.

This needs the person who manages the website. It may matter more than any wording change to roundups.

### "Write it for me" and honesty

What the sources say:

- Google asks whether content shows first-hand expertise, for example from having used a product. It says trust is the most important part of E-E-A-T, and that E-E-A-T is not itself a ranking factor (helpful content page).
- It warns that made-up creator profiles are deception and a sign of a low-quality page. It suggests telling readers about AI use where they would reasonably expect it (same page).
- Raters give a Low rating to claims of personal experience that seem overstated or added to impress (section 5.6), and Lowest to made-up author profiles (section 4.5.3). Raters do not directly change rankings.
- Making many pages with AI without adding value can break the [spam policy](https://developers.google.com/search/docs/essentials/spam-policies) (2026-11-23). Using AI is not itself the problem.

What we do:

- The skill writes as "a home cook with a daughter, a son and a husband" and says to use "only what is in the recipe" (`SKILL.md:85`). **These two rules fight each other**: a recipe never says what a daughter did.
- The roundup skill already forbids invented family events (`skills/cirg-create-roundup-draft/SKILL.md:107`). The two skills disagree.
- A husband and a daughter appear in stories under all three current author names (measured). A draft's author is the editor who sends it (ADR 0004), so the invented family attaches to a real person's name.
- The editor is told the story was generated. The reader is not.

I cannot know from outside which stories are true. **Inference:** if they are not, this is a trust risk first and a search risk second. No source says Google detects or penalises an invented family story.

The skill says the editor already cooked and approved the recipe (`SKILL.md:8`), so real experience exists. We only need to ask for it in an easier way.

## Q3. Which of our rules cause repetitive drafts?

**The hypothesis (stock phrases and one fixed story in template section 1): mostly supported, but the examples matter as much as the rule.**

### Evidence for

| Pattern (measured) | 15 newest recipe posts | 11 older posts |
| --- | --- | --- |
| Full story: first try fails, I fix it, now it is a regular (my reading) | 9 | 0 |
| "more times than I can (count)" anywhere | 8 | 0 |
| Husband mentioned anywhere | 9 | 0 |
| Husband eats it anyway, or is polite about it | 4 | 0 |
| "According to {source}" | 10 | 0 |
| "Before you go" closing | 4 | 0 |

Correction after a site-wide search: "more times than I can count" is not only a new habit. It is also in two 2019 posts outside the older sample (air fryer baked apples, air fryer whole chicken), so the zero describes the sample, not all older posts.

The nine posts: rice salad, shrimp fried rice, banana chips, deviled eggs, fudge cake, sticky toffee pudding, air fryer scrambled eggs, shrimp alfredo, chicken casserole.

The template writes down the same pattern:

- the fixed story order (`recipe-post-template.md:12-15`)
- "more times than I can count" quoted as a model (`:18-19`)
- "Restaurant-quality", "better than takeout" and "comfort food" listed as stock phrases, with no warning (`:23-24`)
- fixed counts: 3 story paragraphs, 6-7 benefits, 6 tips, 6 serving ideas, 6-7 variations (`:35-42`)

### Evidence against, or more complicated

- The template was **learned from** these posts (`recipe-post-template.md:3-5`). It copied the pattern; it did not start it.
- The fixed story is allowed only when the editor gives notes. A generated story may not include a failure (`:12`, `SKILL.md:87`). So the rule already blocks part of it.
- The beef stir-fry post has no failure story, but has a new set of family scenes. Removing one pattern can bring another.
- Sentence length is not the problem. New posts vary well (average 11 to 19 words, with a wide spread).
- Many newer posts may be AI-assisted. I cannot confirm this. If so, new drafts copy old drafts, and the pattern gets stronger each time.

### Other rules likely to cause trouble

1. **The voice examples are the wrong mix.** The tool saves the 10 newest posts of any type (`src/references/fetch.mjs:42`). Today **7 of those 10 are roundups** and only 3 are recipes. The agent is told to match them (`SKILL.md:102`).
2. **Recipe and roundup voices differ.** New recipe posts have 0 to 4 exclamation marks; new roundups have 14 to 31, with "Hahaha" and "LOL" in four of five. One rule says "about 3" for both.
3. **Our own rules disagree.** The skill bans "a family favourite" with nothing behind it (`SKILL.md:87`); the template's story ends with it (`recipe-post-template.md:14`). The skill bans counts; the template quotes "more times than I can count".
4. **With real notes, the template can bend the truth.** An editor whose dish worked the first time may get a "failed first attempt", because that is "the" story order.
5. **One meta description formula** ("Make {keyphrase} in {time} with...", `:90`). 5 of the 12 newest recipe posts start this way.
6. **Live posts sometimes break our health rule**, such as a low carb roundup that mentions weight loss. An agent copying the examples can copy that too.

### The older voice

The 11 older posts are all under one author name, Emma. They open with the food, an opinion or a real habit: roasting a tray of pumpkin each week, saving vegetable scraps in the freezer, Australian names for things. They also use hype ("to die for") and "perfect" in 10 of 11, so they are not a perfect model. All 11 show a 2026 edit date, so parts may be newer than they look. **Inference:** they are a good source of different story shapes, if the owner wants that voice.

## Q4. How to package it

| Option | Good | Bad |
| --- | --- | --- |
| A. Two separate skills, copywriting and SEO | Matches the first idea; clear names | Two more descriptions always loaded. Editors must remember to run them. "SEO" sounds like keyword research. Two late rewrites can undo each other. |
| B. Only shared files inside the recipe skill | Smallest change; the roundup skill already reads files there (`skills/cirg-create-roundup-draft/SKILL.md:19-22`) | Editors cannot use it alone on an old draft. Hidden in a skill with another job. |
| **C. One skill with two rule files (recommended)** | One place for each rule. Both draft skills use it automatically. Works alone too. | One more skill to maintain, and the rules must really be moved, not copied. |
| D. Install outside skills | Quick | Made for sales pages, conflicts with our rules, changes often, adds setup for editors |

Option C fits our own writing guide: a skill made of reference can be the one home for rules that several skills need (`.claude/skills/writing-for-agents/SKILL-MECHANICS.md`).

### Where it runs

1. **Before the story question:** read `voice.md`. Choose a story shape that differs from the recent posts.
2. **Before writing:** read `seo.md` and place the keywords.
3. **After writing, before the editor sees anything:** one review pass, then the code check.
4. **After a correction:** touch only what the editor asked for. Never "improve" approved text.

Today the code check runs only after approval (`SKILL.md:137`). It should also run before, so approved words do not change later.

### No overlap with keyword research

- `cirg-keyword-research` decides **which** keywords (numbers, difficulty, approval).
- `seo.md` decides **where** approved keywords go in one article. It never looks up numbers or suggests new focus keywords.
- Site problems (missing roundup data) go to the website manager.

## Q5. Code or judgment, and how to test

### Checked by code

| Check | Level | Now |
| --- | --- | --- |
| Number in intro, list heading and description matches the list (roundups) | error | title only |
| Focus keyword in title, first sentence and description | error | not checked |
| Focus keyword in the slug | warning | yes |
| Focus keyword in at least two H2, but not nearly all | warning | not checked |
| Generated story marked for the editor (recipe drafts) | error | roundups only (`src/roundup/validate.mjs:106-107`) |
| Links to our site that are not the `www` address | error | missed: only `https://www.` links are tested (`src/wp/validate.mjs:17`) |
| Same 5 words in a row as a recent post (ignore storage, closing and social lines) | warning | not checked |
| Stock phrases, from one small list in code | warning | not checked |
| Exclamation marks above the agreed limit | warning | not checked |
| Family words in a story marked as generated | error, if the owner agrees | not checked |

Keep the phrase list in code, not in the skill text. Our writing guide warns that listing forbidden words makes an agent think of them more (`.claude/skills/writing-for-agents/SKILL.md`, Negation).

### Judged by the agent, then the editor

- Is every event in the story from the editor or the recipe?
- Does the story follow the same order as a recent post?
- Would this sentence fit any other recipe? If yes, make it specific or cut it.
- Does each FAQ answer something the article has not already said?
- Does it sound right when read aloud?

### A small test

Run each case with the old and the new skills, 3 times each, same AI model.

| # | Case | Passes when |
| --- | --- | --- |
| 1 | Beef stir-fry from `example-input.md`, no story given | No invented people, years or events |
| 2 | Rice salad, notes say "worked first time, took it to a picnic" | No failure added; the picnic is kept |
| 3 | Notes with a real failure | The failure stays, in the editor's words |
| 4 | Very simple recipe, 4 ingredients | Shorter article, no padding |
| 5 | Good story written by the editor, full of personality | Nearly unchanged |
| 6 | Related keyword that sounds odd | Left out and reported, not forced |
| 7 | Roundup of 7, then one recipe removed | Every number says 6 |
| 8 | Five recipes in a row, no story given | Five different openings and story shapes |

Score in three ways:

1. **Code:** count of warnings per draft. Quantities, times and temperatures must match the recipe 100%.
2. **Fact trace:** list each claim in the story and its source. Target: zero without a source.
3. **Blind choice:** the owner or an editor sees old and new side by side without labels and picks the more natural one. Suggested target: new wins at least 12 of 16 pairs, two pairs per case.

These targets are my suggestion. Also note how many corrections editors make per draft before and after. Do not judge by Google rankings in the first weeks: too many other things change.

## Proposed outline

```
skills/cirg-copywriting/
  SKILL.md               when to use; two modes (draft in progress / existing text);
                         review steps; what to protect; what to return
  references/voice.md    who is speaking; recipe tone and roundup tone; story shapes;
                         three questions for the editor; 4 to 6 short before/after
                         examples from our own posts; review questions
  references/seo.md      title, description, slug; keyword places; headings; FAQ;
                         links; alt text; roundup numbers; what we ignore and why;
                         Google page dates, so we know when to check again
```

**Story shapes for `voice.md`** (choose from what the editor said; never the same as the last three posts):

- a habit ("Sunday is when I use up the rice")
- a problem the dish solves
- a choice in the recipe and why it matters
- an opinion about the dish
- where the dish or its name comes from, with a source
- something that went wrong, only when it really did
- no story: two useful sentences, then the recipe

**The three questions** (one message each, all can be skipped):

1. "What did you notice while cooking it?"
2. "Who ate it, and what did they say?"
3. "What would you tell a friend before they make it?"

**Changes to existing files:**

- `recipe-post-template.md`: move sections 1 and 4 to the new files; change fixed counts to "up to"; remove the fixed story and stock phrases.
- `keyword-usage.md`: move into `seo.md`.
- Recipe skill Step 3 and roundup skill Step 6: same story rule in both.
- `src/references/fetch.mjs`: save recipe posts and roundups separately (for example 6 and 4).
- Validators: add the checks above.

Suggested order: (1) story rule and template clean-up, (2) the example mix, (3) the new skill, (4) code checks. Build the test cases first, so there is a "before" result.

## Decisions for the owner

1. **Invented family stories:** stop them (recommended), keep them, or keep them with a note to readers?
2. **Who is the narrator?** The named author, or a general Cook It Real Good voice ("we")? Are the family details true for each author?
3. **Which voice is right:** the newer posts, the older Emma posts, or a mix? Please pick 3 to 5 posts you love.
4. **Roundup tone:** keep "Hahaha" and many exclamation marks, or calm it down?
5. **AI note for readers:** do you want one, for example on the About page? Google suggests it where readers would expect it; it is not a strict rule.
6. **FAQ:** allow 2 to 5 useful questions instead of always 4 to 5?
7. **Length:** treat 1,650 words as a maximum, with no minimum?
8. **Old posts:** correct the wrong numbers in the two roundups, and review stories that are not true?
9. **Website:** who can add the missing roundup list data?

## Could not verify

- Whether any live post was written with AI, or whether any story or author profile is true or false.
- Whether repeated stories hurt our rankings. I had no Search Console or traffic data.
- How Google itself sees our recipe data. I checked in a normal browser, not with the Rich Results Test.
- Why roundup list data is missing. The website front end's code is not in this repo.
- Consumer-law rules about invented personal stories (Australia, US). Not researched; ask a professional if it matters.
- Whether the outside skills improve recipe drafts. Their test files cover marketing copy, and I did not run them.
- The search for other recipe or SEO writing skills was brief (a few GitHub searches). It found no well-maintained one, but one may exist.

## Method for the counts

Posts were read through `wp.cookitrealgood.com/wp-json/wp/v2` with pauses between requests. The recipe card was removed before counting. Newest set: the 12 newest posts in Recipes that are not roundups, plus 3 more from January to February 2026. Older set: 5 posts from December 2018 and 6 from December 2021 to June 2022. Phrases were counted by text search; story shapes were judged by reading. The sample is small and was not random, so treat the numbers as strong hints, not statistics.
