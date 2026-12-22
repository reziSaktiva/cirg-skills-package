# Occasion

The **occasion** is the season, holiday or event the article belongs to (Christmas, summer, game day), or "all year". It is not a roundup's theme. Both draft skills follow this page.

## 1. The editor's own occasion comes first

If the editor named one, in the message or in their document ("all year" counts), use it as written: no trend lookup, no research offer, no question.

## 2. Find the trending month

The **trending month** is the month with the most US searches. The focus keyword decides it; related keywords are only extra hints. Look in this order and use the first one found, without asking:

1. **Notion**, the "Google Trend" cell: `trend` in the result of `npm run cirg:keywords lookup "<focus keyword>"` (with `"via": "notion-mcp"`, read that cell yourself). Skip when Notion is not `ready`. Reuse a lookup you already ran.
2. **The keyword files:** the "trending month" of the keyword in `output/keywords-research.md` or `projects/<folder>/keyword.md`. An older value such as `2026-12` means that month, but it may not be the US one: say so when you rely on it.

Neither has one: ask "Research this keyword to see when people search for it? It uses about X Ahrefs units." ("Yes, research it" / "No, continue without it"). Get X from the keyword research skill's estimate step. On yes, follow the `cirg-keyword-research` skill for that keyword (this answer replaces its Step 5 question only when X is the same), then come back here. On no, or when that skill or Ahrefs is not set up, go on without a month.

## 3. Propose, then confirm

Judge from the keyword's words, the recipes and the month. A month alone is not proof (every keyword has one): when the peak says little and nothing else points to an occasion, propose "all year". Occasions follow the US calendar: summer is June to August.

Ask one question with clickable options:

1. Your recommendation first, marked "(Recommended)", with its reason ("peak month in the US: December").
2. One or two other occasions that fit, if any.
3. "All year", unless it is already the recommendation.

The question tool's "Other" choice is where the editor writes their own; use it exactly as written. Say so in the question ("or type your own").

## 4. What it changes

Story, intro, serving ideas, meta description and which internal links you prefer (in a roundup also which recipes you propose first). It never changes a recipe, the focus keyword, the title's keyphrase, the slug, or the rules for categories and tags. The editor's own story stays as written. Never add an invented event to fit the occasion.

If the occasion is days away or has just passed, say once that the post may not rank until next year, and carry on. Never stop for it.
