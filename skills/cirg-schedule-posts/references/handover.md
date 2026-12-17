# Offering posting after approval

The three content skills (`cirg-create-short-videos`, `cirg-create-full-videos`, `cirg-image-edit`) end by offering to post what the editor just approved, and they follow this file for the rules. Each one only says when to ask and which outputs to name; everything else is here, once.

Ask once per run: an edit or a change that is approved again later in the same conversation does not ask again, whatever the first answer was. Done when the editor has answered the question, or when you skipped it because posts is not READY or nothing postable was made.

1. Check readiness: run `npm run cirg:doctor -- --json --offline` and read the `skills` entry for `cirg-schedule-posts`. Posts is READY when that entry has `chosen` true and `ready` is true. (The command exits with an error when some other job is not ready; the entry is still printed, so read it anyway.) When posts is not READY, ask no question and say nothing about posting.
2. Ask: "Post these to social media?", naming the outputs the content skill told you to name (leave out an output that is partly done or failed). Options: "Yes, make the drafts" (Recommended) and "Not now". Say in one sentence that the drafts only wait in Buffer and nothing goes live.
3. "Not now": say "Ask me whenever you want them posted" and stop.
4. "Yes, make the drafts": open `cirg-schedule-posts`'s `SKILL.md` and follow it from its Posting section, naming the recipe (its folder name) and the version of each output just approved, for example "garlic-bread: the reel, version 2, and the story, version 1" (the `v-N` of the file the content skill made). When the editor narrows it ("only the reel", "just the story"), hand over only that output. In a bulk run, ask once for all recipes and name each recipe's outputs.
