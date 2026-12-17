# The reel as an Instagram Reel

Target ID `instagram-reel`. The reel's newest version goes to the Instagram channel as a Reel that is also shown in the profile grid. It is a draft.

## What `cirg posts` prints

`createPost` with the channel ID, the caption as `text`, `saveToDraft: true` and `metadata.instagram`: `type` `reel`, `shouldShareToFeed` `true`, `isAiGenerated` `false` (the footage is real; the editor can ask for it on) and, when the version kept its cut plan, a cover frame in `assets` (`reel-and-story.md`). Use it as printed.

## Limits it checks

- Caption: 2,200 characters at most. Buffer counts in UTF-16 units: each line break counts 2, and an emoji or a bold or italic Unicode letter counts 2 (source: Buffer's Character Limits guide, https://developers.buffer.com/guides/character-limits.md).
- One Instagram channel in the found file, and a caption for `instagram-reel` in the captions file.
- The file must be 100 MB or less. Real reels are often larger: then `cirg posts` refuses and says so. Tell the editor in one sentence that the reel is too big to send yet; do not try another way.

## Writing the caption

Write it from the recipe draft and keyword in the voice of the recipe posts (first person, warm, short sentences, contractions; see `skills/cirg-create-recipe-draft/references/recipe-post-template.md`). Open with the dish and what makes it good, then the one tip or number that sells it, and end by asking readers to save it. Keep line breaks few. Plain text: no markdown, no links (Instagram does not make them clickable).
