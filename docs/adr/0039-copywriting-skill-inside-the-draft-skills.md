# 0039. One copywriting skill inside the draft skills, and only the editor's own stories

Status: accepted

Drafts sounded alike: 9 of 15 recent recipe posts told the same story (first try fails, now a regular), and our own template taught it. With no notes from the editor, the skill invented a family for the narrator, on a post that carries the editor's name. `cirg-copywriting` now holds the voice and SEO rules once, and both draft skills use it while they run.

- **The narrator is the editor.** People, events, habits and results come only from them, through three questions they can skip. Jokes, reactions and talk to the reader are the writer's. Skipped means an opening about the dish and the reader, with nobody in it.
- **Warm before short.** The first version allowed only sourced sentences and any length. In a blind comparison (2026-12-30) the owner preferred the old skills' drafts in 8 of 8 pairs: ours were a third shorter and read like instructions. Accuracy limits what is claimed, not how much is said. After the rewrite the owner chose the new recipe posts in 6 of 6 pairs and the old roundups in 2 of 2: a roundup is read to choose a recipe, so it gets its own, shorter rules. With those the owner chose the new roundup in 3 of 4 pairs.
- **Voice and layout come from different posts.** Five older posts chosen by the owner (`reference/voice/`) show the voice; the 6 newest recipes and 4 newest roundups (`reference/articles/`) show the layout. This changes ADR 0003 and 0008, where the 10 newest posts of any kind did both.
- **Facts stop a draft, style does not.** `validate` returns `errors` (a missing focus keyword, a wrong roundup number, a person nobody mentioned) and `style`, advice the agent acts on once. `create-draft` never shows `style`. The worn phrases live in code, so reading the skill does not put them in the writer's head.
- **Always installed, not a job.** Like the assistant (ADR 0032), it needs no choice and the doctor does not list it.

## Considered Options

- Installing `marketingskills` or `humanizer`: made for sales pages or for any text, and in places against our rules (one lets the agent add facts it knows). We took ideas, not text.
- Two skills, copywriting and SEO: two late rewrites can undo each other, and "SEO" reads like keyword research.
- Keeping "Write it for me" with a note to the editor: readers would still be told things that did not happen.

Published posts and video scripts are out of scope here. We tried short-video scripts in this voice on 2026-12-30, and the owner chose the old ones in 6 of 6 pairs: with 30 seconds, a clear opening, short even steps and a simple ending beat jokes and clever hooks. Their wording stays in `cirg-create-short-videos`. The research is in `research_notes/Copywriting and SEO skills/`.
