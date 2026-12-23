# The full video on YouTube: an unlisted test

The full video (`full`, 16:9, 2 to 3 minutes) goes to one target, `youtube-full`, as a YouTube long video. Buffer's help pages say YouTube takes Shorts only, but Buffer's API has had a long-video type since 2026-11-24 and nobody has yet seen a 16:9 video post that way. So the first post is a **test**: `cirg posts` prints it as **unlisted** (only people with the link can watch it), and the editor decides after seeing the result.

Tell the editor this in two sentences before you ask for the words: "This is a test: Buffer may not accept a long YouTube video yet, so it goes out unlisted, which means only people with the link can see it. If Buffer cannot do it, I'll give you the title and description to paste in YouTube Studio."

## The words to approve

Done when the editor has said yes to the title and the description, saved under `youtube-full` in the captions file (`references/formats.md`):

```json
{ "youtube-full": { "title": "...", "text": "..." } }
```

- **Title** (up to 100 characters): the dish and the payoff, the focus keyword near the front ("Crispy Air Fryer Garlic Bread: The Full Recipe"). `text` is the description (up to 5,000).
- **Description**: three or four plain lines from the recipe draft: what it is, the one tip, and where the printed recipe is (the live article's address when there is one). Chapters wait for a later version of the full video.
- No `<` or `>` in either; `cirg` refuses them. Write `and` or `over`.
- The AI-generated label is off; `"aiGenerated": true` under `youtube-full` only when the editor asks.

## What `cirg posts` prints

One draft: YouTube long video (`regularVideo`), privacy `unlisted`, category Howto & Style (26), not made for kids, title and description checked. YouTube takes no cover frame through Buffer. A full video over Buffer's 100 MB is posted as `full-upload.mp4` beside the version (`references/upload-copies.md`); a file that stays too big is refused, and then the Studio route below is the way.

Create the draft as the Posting section says, then run the `record` command printed with the post, adding `--notes="Unlisted test through Buffer."`. The record keeps `via` as `buffer`.

## Did Buffer carry it?

A draft in Buffer is not proof: Buffer may accept the draft and fail when it publishes. The test is passed when the post has gone out (the editor scheduled it, Posting section) and YouTube Studio shows the video, unlisted, as a normal 16:9 video. Say so to the editor, and ask them to look in YouTube Studio once it is sent.

It failed when `create_post` rejects the draft or its type, Buffer shows the post with an error, or YouTube shows a Short or no video. Say it in one sentence ("Buffer could not post the full video to YouTube, so let's upload it in YouTube Studio") and do not try again with changed values.

## The YouTube Studio route

Done when the editor has the title, the description and the file, and the record names the route.

1. Show the title and the description exactly as approved, each as plain text the editor can copy. Name the file to upload: the finished full video, `output/<recipe>/videos/full/v-N/<recipe slug>-full.mp4` (never the `-wo-sounds` one; an older version holds `full.mp4`; the original, not the upload copy: YouTube Studio has no 100 MB limit).
2. Give the steps in plain words: in YouTube Studio click Create, Upload videos, pick the file; paste the title and the description; choose "No, it's not made for kids"; under Show more set the category to Howto & Style; set Visibility to Unlisted; Save or Publish.
3. When the editor says it is uploaded, record the route (the video's address as `--post-id` only if the editor gives it):

   `npm run cirg:posts -- record <recipe> --target=youtube-full --via=youtube-studio --version=<N> --notes="Buffer could not post the 16:9 video; uploaded unlisted in YouTube Studio."`

   With `--via=youtube-studio` the channel and the post ID are optional and the status is `sent`. If a Buffer draft was already recorded for this version, update it with the same post ID, `--status=error` and a note, so the record shows both.
4. Making the video public is the editor's choice in YouTube Studio (Visibility), whichever route it took.
