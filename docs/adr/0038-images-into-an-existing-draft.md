# 0038. The image skill fills an existing WordPress draft, after a local preview

Status: accepted, built. The block editor and Preview check below is still open.

Putting images into the draft was step 5 of the **recipe workflow**, done by hand (ADR 0032). `cirg-image-edit` now does it for recipe articles, once the editor is happy with the images. It is the first time a skill changes a post that already exists on the site.

- **Only a draft, only the photo spots.** The CLI reads the post's current content from WordPress and replaces only the **photo spots** still in it, so text the editor changed there stays. A published or scheduled post is never changed. An image is replaced later only if the skill added it. Nothing is deleted from the Media library.
- **Preview first.** The article is shown with its images as a page on the editor's computer, with the empty spots and unused photos listed. Nothing is uploaded before the editor's yes.
- **The recipe's folder remembers the draft**: the post, and which image went into which spot. A draft with no record is found by its slug and confirmed by the editor.
- **Step photos are the editor's own**, from `footage/<recipe>/steps/`. The agent matches them to the steps; a missing photo never blocks.
- **Core REST**, with the editor's own application password, as for roundups (ADR 0035): the site plugin's ability only creates drafts (ADR 0004).

## Proven on the live site (2026-12-29, issue #190)

Tested on one unpublished draft titled "CIRG TEST", made with the create-draft ability, with an administrator's application password.

- **Updating the content is safe.** `content.raw` read back byte for byte as it was sent. Outside the filled photo spots nothing changed: text, the empty spot, the FAQ block, the reusable block reference and the recipe card block. The recipe card's data and the reusable block itself were unchanged, and the post stayed a draft.
- **The card photo can be set** without changing the card's other fields, by setting the recipe's own featured image. `image_id` and `image_url` follow it; so do the unset pin image and video thumbnail, which fall back to it.
- **Not yet checked:** that the block editor accepts the image blocks without "unexpected content", and Preview. Both need a browser login, so the owner checks them. The rendered content returned by REST shows the images, the FAQ and the card.

### Requests that work

Base `https://wp.cookitrealgood.com/wp-json/wp/v2`, Basic auth.

| Step | Request |
| --- | --- |
| Upload | `POST media?alt_text=<alt>`, raw bytes, `Content-Type: image/jpeg`, `Content-Disposition: attachment; filename="<name>.jpg"`. Answers 201 with `id`, `source_url`, `media_details.sizes`. |
| Read the draft | `GET posts/<id>?context=edit`: `status`, `content.raw` |
| Fill the spots and set the featured image | `POST posts/<id>` with `{"content": "<whole content.raw with spots replaced>", "featured_media": <media id>}` |
| Set the card photo | `POST wprm_recipe/<recipe id>` with `{"featured_media": <media id>}`. The recipe id is in the card block of the content. |

A filled spot replaces the photo spot's whole paragraph block with the image block, several joined by a blank line:

```html
<!-- wp:image {"id":24678,"sizeSlug":"large","linkDestination":"none"} -->
<figure class="wp-block-image size-large"><img src="<media_details.sizes.large.source_url>" alt="alt text" class="wp-image-24678"/></figure>
<!-- /wp:image -->
```

`full` uses `source_url`. An image no wider than 1024 px has no `large` size, so fall back to `source_url`.

### What the later tickets must allow for

- Read the photo spots from `content.raw`, not from `draft.json`: the create-draft ability re-encodes the block comment JSON (in the FAQ block, `&` becomes `\u0026` and an escaped quote `\u0022`) and replaces `[[RECIPE_CARD]]` with the card block.
- A draft's `date` moves to the time of the update. That is normal WordPress behaviour for drafts.
- After the update Yoast's `og_image` showed the first image in the content, not the featured image. Whether publishing corrects this is not checked.
- Not tried with the Editor role.

## Considered options

- Sending the content again from `draft.json`: simpler, but it erases what the editor changed on WordPress.
- Uploading first and previewing on WordPress: a real preview, but it leaves files on the site when the editor says no.
- Step photos from video frames: no extra shooting, but softer pictures. Left for later.
- Roundups too: they have one main photo spot, and the list already shows each recipe's photo. Left for later.
