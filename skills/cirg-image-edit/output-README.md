## Recipe images

- `output/<recipe>/images/<type>/v-1/<type>.jpg`: the finished image, one folder per type: `featured`, `cover`, `ingredient`, `story`, `pinterest`, `pinterest-hidden`, `instagram-post`, `tiktok-cover`. A type may be missing if there was no suitable photo.
- Every edit you ask for makes a new version (`v-2`, `v-3`, ...) of only the images that changed. Old versions are kept; the highest number is the newest.
- `v-N/assets/`: what made that version: the photo used (`source.jpg`), the crop (`crop.json`) and the text placed on it (`text.json`).
- `output/<recipe>/images/contact-sheet.jpg`: the newest version of every image on one page, to check quickly.
- `output/<recipe>/article/preview.html`: the recipe's WordPress draft with these images in place, to look at in a browser. Nothing is sent to the site to make it; the images are added to the draft only after your yes.
- `projects/<recipe>/images/crop-plan.json`: the agent's choices (which photo, where to crop, title). It changes when you ask for an edit.

To make them, put your photos in `footage/<recipe>/` (photos of the cooking steps, for the article, go in `footage/<recipe>/steps/`) and ask your AI agent: "make the images for this recipe". Your original photos are never changed. Nothing is posted on its own: once you approve the work, your agent can offer to make drafts in Buffer (if you chose the posts job), and nothing is scheduled until you say yes.
