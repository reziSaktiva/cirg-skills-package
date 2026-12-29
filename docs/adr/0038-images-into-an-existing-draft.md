# 0038. The image skill fills an existing WordPress draft, after a local preview

Status: accepted, not built

Putting images into the draft was step 5 of the **recipe workflow**, done by hand (ADR 0032). `cirg-image-edit` will do it for recipe articles, once the editor is happy with the images. It is the first time a skill changes a post that already exists on the site.

- **Only a draft, only the photo spots.** The CLI reads the post's current content from WordPress and replaces only the **photo spots** still in it, so text the editor changed there stays. A published or scheduled post is never changed. An image is replaced later only if the skill added it. Nothing is deleted from the Media library.
- **Preview first.** The article is shown with its images as a page on the editor's computer, with the empty spots and unused photos listed. Nothing is uploaded before the editor's yes.
- **The recipe's folder remembers the draft**: the post, and which image went into which spot. A draft with no record is found by its slug and confirmed by the editor.
- **Step photos are the editor's own**, from `footage/<recipe>/steps/`. The agent matches them to the steps; a missing photo never blocks.
- **Core REST**, with the editor's own application password, as for roundups (ADR 0035): the site plugin's ability only creates drafts (ADR 0004).

## To prove on the live site first

With one draft titled "CIRG TEST", never published: that updating the content keeps the recipe card intact, and whether the recipe card's photo can be set. If the card photo cannot, the editor adds it by hand and the rest still ships.

## Considered options

- Sending the content again from `draft.json`: simpler, but it erases what the editor changed on WordPress.
- Uploading first and previewing on WordPress: a real preview, but it leaves files on the site when the editor says no.
- Step photos from video frames: no extra shooting, but softer pictures. Left for later.
- Roundups too: they have one main photo spot, and the list already shows each recipe's photo. Left for later.
