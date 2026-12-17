# The reel and the story on every network

The reel's newest version goes to four networks and the story's to two, each as a draft. `cirg posts plan` prints one post per target; each target's words live under its ID in the captions file.

| Target ID | Goes to | Words in the captions file |
| --- | --- | --- |
| `instagram-reel` | Instagram Reel, also in the grid | `text`: the caption (see `instagram-reel.md`) |
| `tiktok` | TikTok video | `text`: the caption |
| `youtube-short` | YouTube Short | `title` and `text` (the description) |
| `facebook-reel` | Facebook Reel on the Page | `text`: the caption |
| `instagram-story` | Instagram Story | nothing |
| `facebook-story` | Facebook Story on the Page | nothing |

Every target also takes `"aiGenerated": true` when the editor asks for the AI-generated label on that post (see below).

## Show the editor these, per network

Done when the editor has seen and approved every line below for the targets in the plan. Show each under its network's name as plain text. Stories have no words: say "the stories go without a caption" and nothing else.

- **TikTok caption**: up to 2,200 characters.
- **YouTube Short title** (up to 100) **and description** (up to 5,000): no `<` or `>` in either; `cirg` refuses them.
- **Facebook Reel caption**: up to 5,000 characters.
- **Instagram Reel caption**: as in `instagram-reel.md`.

Characters are counted as Buffer counts them (an emoji counts 2, a bold Unicode letter 2); `cirg` does the counting. A refusal names the network and how many characters to cut: shorten, show the editor, and ask again.

## Writing each one

Write from the recipe draft and keyword in the brand voice (`skills/cirg-create-recipe-draft/references/recipe-post-template.md`): first person, warm, short sentences, contractions, plain text.

- **TikTok**: one or two short lines. Lead with the dish and the one thing that makes it good; end with a nudge to save it. A few hashtags at most (the dish, `#airfryer` style), at the end.
- **YouTube Short title**: the dish and the payoff in plain words ("Crispy Air Fryer Garlic Bread in 8 Minutes"), with the focus keyword near the front. No `<`, `>`, or clickbait caps.
- **YouTube Short description**: two or three lines: what it is, the one tip, and where the full recipe is (the article's address if it is live). Write `and` or `over`, never `>` or `<`.
- **Facebook Reel**: a friendly sentence or two, as if telling a neighbour; one question to invite comments works well.

## The AI-generated label

Off unless the editor asks for it on a post. Ask once, only if they bring it up ("put the AI label on the TikTok"): save `"aiGenerated": true` under that target. Instagram, TikTok and YouTube take the label through Buffer; Facebook does not, so `cirg` sets nothing there and says so in the post's summary: tell the editor. Anything but `true` or `false` is refused.

## The cover frame

Instagram Reel and TikTok get a cover that is a frame of the hero shot: `cirg` finds it from the cut plan the version was made from (the middle of its first segment) and prints it in the post as `createPost.assets.videos[0].metadata.thumbnailOffset` (milliseconds). YouTube, Facebook and the stories get none: no cover is set there, and Buffer takes a frame only, never a separate image. A version made before cut plans were kept has no cover frame; the post prints without one and the network picks its own.

When you attach the uploaded file in `assets`, build that video entry from the printed one: keep its `metadata` as printed and add the uploaded file's ID the way `create_post` asks. A post printed with no `assets` gets the file attached with no metadata.

## When something is skipped or refused

- **Reel over 90 seconds**: no Facebook Reel; `cirg` prints a note. Tell the editor in one sentence ("The reel is 94 seconds and Facebook Reels stop at 90, so it goes to the other three") and carry on with the rest.
- **Story over 60 seconds**: refused for both networks; the story has to be shortened first.
- **A missing channel** (for example no TikTok connected): that network is refused with the reason; the team lead connects it (`guides/BUFFER-SETUP.md`). The other networks' drafts are still printed, but create none until the run exits 0.

## Saving the captions

One entry per target. A run of only stories needs no captions file; with a reel or any other output the file is needed, and an entry for each target that takes words.

```json
{
  "instagram-reel": { "text": "..." },
  "tiktok": { "text": "...", "aiGenerated": true },
  "youtube-short": { "title": "...", "text": "..." },
  "facebook-reel": { "text": "..." }
}
```
