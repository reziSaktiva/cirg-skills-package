# 0035. Roundup drafts fill a WP Recipe Maker List through core REST

Status: accepted

A **Recipe roundup** draft uses a WP Recipe Maker List, like the current roundups. The CLI creates the List with `POST /wp-json/wp/v2/wprm_list`, then the post with `POST /wp-json/wp/v2/posts`, both as `draft`, with the editor's own application password. The site plugin needs no change.

This is an exception to ADR 0004, which still holds for recipe posts: its ability expects a recipe card, and a roundup has none to rebuild.

`cirg roundup create-draft` (#165) also uploads an editor's photo of another site's recipe with `POST /wp-json/wp/v2/media`, and sets the Yoast fields through the same MCP ability as the recipe draft, because core REST does not carry them. A run on 2026-12-22 confirmed the slug lookup across draft statuses and the meta description; the photo upload has only fake-site tests.

Tested on the live site on 2026-12-22 (#161, WPRM 10.9.3) with three own recipes and one other-site recipe. All four items read back as sent, and the draft post embedding the List rendered all four in `content.rendered` (authenticated, `context=edit`).

## Request shape that worked

The `list` field is missing from the REST schema and `OPTIONS`, but the plugin reads it from the raw request.

```json
{
  "title": "CIRG TEST roundup list (ticket 161)",
  "status": "draft",
  "list": {
    "name": "CIRG TEST roundup list (ticket 161)",
    "note": "CIRG TEST. Safe to delete.",
    "template": "default",
    "metadata_output": true,
    "metadata_name": "CIRG TEST",
    "metadata_description": "CIRG TEST",
    "items": [
      { "uid": 0, "type": "roundup", "data": { "type": "internal", "id": 18038, "link": "", "nofollow": "", "newtab": "1", "image": 0, "image_url": "", "credit": "", "name": "Salmon Air Fryer Recipe", "button": "", "summary": "<p>...</p>" } },
      { "uid": 1, "type": "roundup", "data": { "type": "external", "id": 0, "link": "https://example.com/recipe/", "nofollow": "", "newtab": "1", "image": 0, "image_url": "", "credit": "example.com", "name": "...", "button": "", "summary": "<p>...</p>" } }
    ]
  }
}
```

Post content that embeds it (`123` is the List id):

```
<!-- wp:wp-recipe-maker/list {"id":123} -->
[wprm-list id="123"]
<!-- /wp:wp-recipe-maker/list -->
```

- An internal item's `id` is the WP Recipe Maker recipe id (`GET /wp-json/wp/v2/wprm_recipe?search=`), not the post id.
- `image: 0` with an empty `image_url` shows the recipe's own photo. The other-site item had no photo and rendered without one.
- Send every `data` key. From the plugin source, an item with no recipe id (internal) or no link (other site) is dropped without an error, so compare the item count after reading the List back.

## Not tested, because it needs publishing or a wp-admin sign-in

- The post preview and block editor in a browser.
- What visitors see after an editor publishes the post. From the plugin source, saving the post queues the List to take the post's status on the next wp-admin load, and the shortcode does not check the List's status.
- The `ItemList` metadata: it was not in the REST rendering of the draft.

Rejected: ordinary text and image blocks (the #160 fallback, not needed; loses ratings); adding a roundup ability to the site plugin (a List needs none).
