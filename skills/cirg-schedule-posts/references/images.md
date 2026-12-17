# The images: Instagram feed post and Pinterest pin

Two target IDs, each a draft: `instagram-post` (the newest `instagram-post` image, on the Instagram feed) and `pinterest` (the newest `pinterest` image, as a pin with a title, a board and a link to the live article). `--outputs=pinterest` posts the pin alone; `--versions=pinterest:2` names a version.

## Captions file

```json
{
  "instagram-post": { "text": "..." },
  "pinterest": { "title": "...", "text": "...", "board": "Easy dinners" }
}
```

`board` is optional: the board for this pin only, by name or ID. Leave it out to use the editor's default.

## Limits it checks

- Instagram caption: 2,200 characters, each line break and emoji counting 2, the same as the reel.
- Pinterest title: 100 characters. Pinterest description (the `text`): 500. Buffer counts in UTF-16 units, so an emoji counts 2. Source: Buffer's Character Limits guide, https://developers.buffer.com/guides/character-limits.md, read 2026-12-17.
- One Pinterest channel in the found file, and the boards in `pinterestBoards`.

A refused post is fixed and run again; the other posts in the run are still printed.

## The Pinterest board

Buffer has no default board, so the editor picks one the first time and it is saved in `cirg.json`.

1. Read the boards every time: `get_channel` for the Pinterest channel, saved as `pinterestBoards` in the found file (the exit-5 answer names it).
2. With no saved board, the pin is refused and the reason lists the boards. Ask the editor in one question which board their pins go on, then run `npm run cirg:posts -- board --found=<foundFile> --choose="<board name>"`. It saves the board; run `plan` again. A saved board is reused for every pin.
3. For one pin on another board, put `"board"` in that pin's captions. The saved board stays. To change the default, run the `board` command again.
4. A saved board that has gone from the list is refused the same way: ask again.

`npm run cirg:posts -- board` with no flags shows the saved board.

## The live article

The pin links to the recipe's article, which `cirg posts` looks up on the public site by the post's slug (`projects/<recipe>/draft/draft.json`, or the recipe's folder name when there is no draft). No sign-in is involved.

- The article is not live yet: the pin is `skipped` with a note, and the other posts are printed as usual (exit 0). Tell the editor the pin waits for the article to be published, then run `plan` again once it is. Do not create a pin without the link.
- The site could not be asked: the pin waits too, and the note says so. Run it again in a moment.

## `createPost` it prints

- Instagram feed: `saveToDraft: true`, `metadata.instagram` with `type` `post`, `shouldShareToFeed` `true`, `isAiGenerated` `false` unless the editor asked for the AI-generated label on this post (see below).
- Pinterest: `text` is the description, `metadata.pinterest` has `boardServiceId`, `title` and `url`. Use them as printed. Upload the image from the post's `upload` as for any output.

## The AI-generated label

Off unless the editor asks for it on a post. Photos the team edited are real, so do not suggest it; if the editor asks, add `"aiGenerated": true` to that post's captions entry (`"instagram-post": { "text": "...", "aiGenerated": true }`), as `references/reel-and-story.md` describes for the video posts. The Instagram feed post takes it and prints `isAiGenerated: true`. Pinterest has no such flag through Buffer, so the pin ignores it.

## Writing the words

- Instagram caption: as `references/instagram-reel.md` says (recipe voice, dish first, one tip, end with save it), written for a photo. Plain text, no links.
- Pinterest title: the dish with the words people search for, in plain title case, under 100 characters ("Air Fryer Garlic Bread").
- Pinterest description: two or three short sentences, what it is and why it is good, with the recipe's focus keyword once. Plain text, no link (the pin's link is the article), no hashtags.
