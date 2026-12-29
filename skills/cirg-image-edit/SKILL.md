---
name: cirg-image-edit
description: Turn an editor's recipe photos into the eight branded Cook It Real Good images (Pinterest pin, Pinterest hidden, Instagram story, Instagram post, Facebook cover, TikTok cover, blog featured, ingredient), for one recipe, a whole folder of recipes, some images only, or changes to images already made. Use when an editor sends a folder of photos and asks for the social and website images, asks to change one of them, or asks to see the recipe's article with its images in place or to add them to its WordPress draft.
---

# CIRG Image Edit

The user is a content editor, not a developer: plain English, no raw JSON, command output, role names or tool names unless asked; explain any problem in one sentence with what to do. You look at the photos, choose the best one for each image and where to crop it. The `cirg images` command does the cropping, text and logo exactly the same way every time, and saves every image as a near-lossless JPEG so it keeps the quality of the raw photo. You never edit the original photos, never repaint or add anything to the food. Posting the finished pin and Instagram post is the job of `cirg-schedule-posts`, which you offer in Step 6 and which sends nothing until the editor says yes.

The goal is that the editor gives a folder and gets finished images. Do the work yourself and ask only what is listed under "The only questions". Never stop on a warning: fix it, or finish and say what needs a look.

## Files

| File | Use |
| --- | --- |
| `references/formats.md` | The eight images: size, which kind of photo, what text and overlay each has. |
| `references/crop-plan.md` | The `crop-plan.json` format and every field. |
| `assets/` | Brand fonts, logo and overlay patterns. The command reads them; you never edit them. |

## The eight images

Say these names to the editor. The name in brackets is the role name used in the command and the plan file; never say it to the editor.

| Image | Used for | Photo kind | Text on it |
| --- | --- | --- | --- |
| Pinterest pin (`pinterest`) | The main Pinterest pin | close-up | title, category, website |
| Pinterest hidden (`pinterest-hidden`) | The hidden pin image inside the blog post | close-up | website |
| Instagram story (`story`) | Instagram stories | close-up | title, category |
| Instagram post (`instagram-post`) | A clean feed post | close-up | none |
| Facebook cover (`cover`) | Facebook | close-up | title, category, website |
| TikTok cover (`tiktok-cover`) | The cover of the recipe video | wide shot | seconds line, title, logo |
| Blog featured (`featured`) | The WordPress featured image | side view | none |
| Ingredient (`ingredient`) | The ingredients picture in the article | flat lay | a label on each ingredient |

## The only questions

Ask one question per message, then stop and wait. Always ask with your question tool (for example `AskUserQuestion`): 2 to 4 clickable options, recommended first, marked "(Recommended)". Typing is only for the tool's "Other" choice. Say in one sentence why you ask. Skip any question already answered. If you have no question tool, use numbered options and say "Reply with the number."

You may ask only these:

1. **The folder**, when none was given and `footage/` has no photos. Offer only folders that contain image files (never `guides`, `output`, `projects`, `node_modules` or hidden folders), plus "Other" for a path. The usual place is `footage/<recipe>/`, named after the focus keyword; the commands read `footage/` when no folder is given.
2. **Title and category** of a recipe, when the command lists them in `needsInput` (there is no recipe draft to take them from). For a title, first the title printed on the photos if there is one, otherwise 2 to 3 wordings that match the dish, labelled as suggestions to check and never marked "(Recommended)". For a category the usual ones (Desserts, Dinner, Breakfast). "Other" takes anything else.
3. **Ingredients**, only when the ingredient image will be made and the recipe draft has no list.
4. **A mixed folder** (loose photos and recipe subfolders): which to use.
5. **A plan that already exists:** "Change the images I already made" (Recommended) or "Start over". Never start over without this answer.
6. **After rendering, one check:** "Happy with these?" (Step 4).
7. **When changing an image:** the new value the editor did not give (for example "What should the new title be?"), the menu questions under "Changing an image", and "Happy with it now?".
8. **The images in the article** (Step 5b): "Do you want to set these images in the article?", or after a change to an image already there, "Replace it in the article draft?"
9. **A draft found by its slug** (Step 5b): "Is this the article?"
10. **No article on WordPress yet** (Step 5b): "Create the draft first?"
11. **The preview** (Step 5b): "Add these images to the draft?"
12. **Step photos that are missing** (Step 5b): "I'll add them now" or "Continue without them".

Nothing else beyond these twelve. In particular do not ask which mode to use, which photo suits which image, or how many seconds the video takes. In a bulk run ask the missing titles and categories together, one clickable question per recipe (or the tool's multi-question form, up to four recipes at a time), and ask "Happy with these?" once for all recipes.

## Step 0. Choose the mode yourself

Decide from the editor's words and from whether `projects/<recipe>/images/crop-plan.json` already exists. Do not ask.

| Mode | When | Do |
| --- | --- | --- |
| New run | A photo folder with one recipe, no plan yet. | Steps 1 to 5. |
| Bulk run | A folder with one subfolder per recipe. | Steps 1 to 5, one set of questions for all recipes. |
| Some images only | "just the Facebook cover", "only the ingredient image". | Steps 1 to 5 for those images, rendering with `--only=<role,role>`. Report only those. |
| Edit | Images exist and the editor wants a change. | "Changing an image" below. Never run `auto` again. |

If the folder has a plan already and the editor only gave the folder, that is question 5.

## Step 1. Preflight

Start with: "I'll look at your photos, pick the best one for each image, make them, and show you the result."

Run `npm run cirg:check cirg-image-edit`. If `fonts.missing` is not empty, stop and say the brand fonts are missing from the install: they should run the install command again in this folder (`init`), and tell the team lead if it still fails. For any other problem, point them to `guides/TROUBLESHOOTING.md`.

## Step 2. Make everything in one go

Run `npm run cirg:images -- auto <folder>` (the `--` is needed so npm passes flags such as `--force` and `--only` on to cirg). It makes the crop plan, picks a photo and crop centre for each image from sharpness and where the detail is, and renders straight away when nothing is missing. It fills title, category and ingredients from `projects/<recipe>/draft/draft.json` when a draft exists (the photo folder must have the recipe folder's name for this). The TikTok cover says 30 seconds unless the editor said otherwise; do not ask.

Read `needsInput` in the result. If it lists anything that is not optional, nothing was rendered: ask about each item (the questions above), one at a time, in the order listed, then run the same command again with `--force` and the answers as flags (one recipe at a time): `--title="Chocolate Cake" --category=Desserts --ingredients="Flour,Eggs"`. An item marked `optional` can be skipped.

- `mixed-folder`: ask which to use. Loose photos as one recipe: run again with `--force --loose-only`. Subfolders as separate recipes: run `auto` on each subfolder path.
- In a bulk run the flags do not work: put the answers in each recipe's `crop-plan.json` (format in `references/crop-plan.md`) and run `apply projects`.

## Step 3. Check yourself and fix, without stopping

`auto` cannot tell a close-up from a flat lay, so do this check yourself. Open `output/<recipe>/images/contact-sheet.jpg` and the original photos. Name each photo's kind: close-up, wide shot, side view or flat lay (`references/formats.md`). Reject blurry, dark or cluttered photos. If a choice is wrong, run `auto` again with `--force` and name the photos: `--close-up=a.jpg --wide=b.jpg --side=c.jpg --flat=d.jpg` (one recipe at a time; repeat the title flags if there is no draft). To fix one image only, edit that role's `source` or `crop` in `crop-plan.json` and run `apply <plan> --only=<role>`. If no photo of the right kind exists, skip that image and say so in the report; never stretch a wrong kind of photo to fill it.

Crop rules, when you set a `crop` yourself (source-photo pixels):

- Pinterest pin, Instagram story, Facebook cover: keep the top third calm (title goes there) and the dish in the middle; for the Pinterest pin and Facebook cover keep the bottom 10% free of important detail (website goes there).
- Pinterest hidden: dish in the middle; bottom 15% free.
- TikTok cover: a white box covers the middle 77% of the width and 29% of the height. Put the dish so the box hides as little as possible, or sits on plain background.
- Instagram post, blog featured: no text; centre the dish.
- Facebook cover and Pinterest pin have white text and need a darker or blurred area behind the title; prefer a crop where the top is the background, not a white plate.

**Ingredient image.** Only when it is being made. `auto` never renders it, because it needs labels; it only suggests a photo as `ingredientCandidate` (check it really is the flat lay of separate ingredients). Set `outputs.ingredient.source` to that photo in `crop-plan.json`, then write `labels`: one per ingredient visible, text the short common name (1 to 3 words, "Plain Flour", not "plain flour, sifted"), plus `x`,`y` the label's centre in the 1922x1281 output. Place each label just above or beside its item, never over it, never overlapping another label or leaving the image. Render only this image with `npm run cirg:images -- apply <plan> --only=ingredient`, open the new `ingredient.jpg` (the `file` in the output), fix any label that overlaps something or sits far from its item, and render again. After 3 tries, stop trying: render the rest and say in the report that the ingredient image needs a look.

**Warnings.** The command checks every image and lists `warnings` with a plain-English `message`. Each message starts with a role name; always say it to the editor by the image's purpose name (for example "Facebook cover", not `cover`). Fix what you can, in this order, without asking:

- `text-on-bright` (white text on a bright area): crop so the text sits on a darker or blurrier area.
- `text-shrunk` (a long title or category was shrunk a lot): shrink is fine unless it is hard to read; then offer a shorter title in the final check.
- `small-photo` (the crop was enlarged a lot, so it may look soft): try a wider crop or a larger photo of the same kind. If none helps, keep the image and say in the report which image may look soft and why. Never skip an image for this.
- `damaged-photo`: use another photo of the same kind.

Fix a single image by editing its `crop` and running `apply <plan> --only=<role>`. If a role fails, the result says why in `failed`; fix the plan and run again.

## Step 4. Show the result and ask once

Open `output/<recipe>/images/contact-sheet.jpg` and check that nothing important is cut off. Show it to the editor (one contact sheet per recipe in a bulk run). Then ask one question: "Happy with these?" with the options "Yes, they are good" (Recommended) and "I want to change something".

On the second, go to "Changing an image". When they are happy, whether at once or after changes, always go on to Step 5, then Step 5b, then Step 6: a change before the approval never skips them.

## Step 5. Report

Tell the editor where the images are (`output/<recipe>/images/`, one folder per image with its versions), and list the images made by their purpose names. Add, in plain words:

- Any image left out and why (no photo of the right kind).
- Any image that may look soft because the photo was small, or that needs a look (ingredient labels). Name each image by its purpose name.
- "The TikTok cover says 30 seconds. Tell me if the video is a different length."
- "To change anything, tell me which image and what to change."

In a bulk run, a short list per recipe.

Then log it, once per recipe: `npm run cirg:log -- images projects/<recipe>`. It adds one row per image (made, made with a note, or not made) by itself; do not type rows. After "Changing an image", run it again with only the images you re-rendered: `npm run cirg:log -- images projects/<recipe> --only=<role>,<role>` (role names from the plan file), and only if the result changed. Never show the editor the command or its output; at most say "I added this to your log".

## Step 5b. Offer to set the images in the article

Right after Step 5 and before the posting offer, and only for a recipe that has an article draft (`projects/<recipe>/draft/draft.json`, or `projects/<recipe>/draft/wordpress.json`); otherwise say nothing about it and go to Step 6. Ask "Do you want to set these images in the article?" ("Yes, show me" / "Not now"), once for all recipes of a bulk run: name the recipes it covers, only those with an article draft. The editor can also ask for this later, in any words; then start here. After "Not now", go to Step 6.

The editor first sees the article as a preview on their own computer; nothing is uploaded or changed on WordPress before their yes to that preview. Do one recipe at a time, each with its own preview and its own yes; a yes to one is never a yes to another. A "no", a "Not now", a refusal or a failure ends only that recipe: go on to the next one, and at the end say which recipes got their images and which did not, and why. Below, "stop here" and "go to Step 6" mean this recipe is finished; go to Step 6 only after the last one. Run `npm run cirg:images -- preview <recipe>`. It reads the post as it is on WordPress now and writes nothing there. WordPress is an optional account: a message that says to say "connect wp" means the login is missing or rejected; tell the editor in one sentence, offer to connect it (`cirg-setup` skill), then run the command again. The images are made either way.

The result's `status`:

- `confirm`: the draft was found by its slug only. Name its title and edit link and ask "Is this the article?" ("Yes, that is it" / "No"). On yes, run the command again with `--post=<postId>`. On no, stop here.
- `no-post`: the article is not on WordPress yet. Ask "Create the draft first?" ("Yes, create it" / "Not now"). On yes, follow Step 8 of `cirg-create-recipe-draft` (its own approval and its own yes), then run the preview again.
- `ready`: match the step photos first (below), then open the page in `preview` for the editor (in your browser pane, or give the file's full path). In plain words, name the photo spots still empty (`empty`), the images not used (`unused`) and anything in `warnings`.

**Step photos** are the editor's own photos of the steps, in `footage/<recipe>/steps/` (`stepFolder`). They get no text and are not on the contact sheet. The preview resizes them and lists them in `stepPhotos`, but you decide where each one goes:

1. Look at every photo in `stepPhotos` and match it to the step it shows, by what is in the picture, never by its file name. A step is a spot whose `what` is in `missingSteps` or already has step photos.
2. In `placement.json` put each in that spot's `images` as `{"image": "step", "file": "<photo>", "alt": "..."}`, with your own alt text for each, saying what it shows. Several photos of one step go in filename order. A photo that fits no step stays out; never force it into one.
3. Run the preview again. It names the photos left out (`unused`); tell the editor which.
4. If `missingSteps` is not empty, name those steps in plain words and ask: "I'll add them now" or "Continue without them". On the first, give the folder's path, wait for them to say it is done, then preview and match again. On the second, go on; those spots stay in the draft. Missing photos never stop anything, and do not ask again about the same ones unless the editor adds photos.

A refusal ("... is published, not a draft ...") is final: tell the editor that sentence and go to Step 6.

After the preview, ask "Add these images to the draft?" ("Yes, add them to the draft" / "Change something" / "Not now"). After "Not now", go on without sending; nothing is left on the site. On "Change something" the editor may ask to move, swap or remove a photo in their own words. Edit `projects/<recipe>/draft/placement.json` (never show it): each entry in `spots` has the spot's text (`what`) and its `images` in order, each `{"image": "instagram-post" | "ingredient" | "featured", "alt": "..."}` or, for a step photo, `{"image": "step", "file": "<photo>", "alt": "..."}` (`alt` is optional). Move an entry between spots to move it; empty the list to remove it. `featured` is the featured image and the card photo; set it to `null` to remove it. A featured image the editor set on WordPress stays unless they ask to replace it; then add `"replace": true` to `featured`. Run the preview command again, show it and ask again.

On "Yes, add them to the draft", run `npm run cirg:images -- send <recipe>`. Run it only after that yes, to the preview as it is now: after any change, preview and ask again. It uploads lighter copies, fills the photo spots, sets the featured image and the card photo, and adds the log row itself (do not log it again). Then, in plain words, give the edit link (`editUrl`; they need to be signed in) and what is still to do: the spots still empty (`empty`), each image in `failed` and why, everything in `warnings`, and that they check it with Preview and publish when they are ready.

If something in `failed` can be tried again ("try again" in any words), run the preview, show it, ask, and send again: images already uploaded are not uploaded twice. If `send` says the photo spots changed since the preview, run the preview again and ask again. Never add or upload an image to WordPress another way, and never change the post's status.

## Step 6. Offer posting

Right after Step 5b, offer to post what was just approved, once per run ("Changing an image" and its new approval do not ask again in the same conversation), following `references/handover.md` in `cirg-schedule-posts` for the readiness check, the question and the hand-over. Name what this run made and the editor approved: the Pinterest pin (`pinterest`) and the Instagram post (`instagram-post`), whichever were rendered, as "the Pinterest pin and the Instagram post", "the Pinterest pin" or "the Instagram post"; the other images are not part of this question, and when the run made neither there is no question. Hand over each recipe and the `version` in the `apply` output, for example "garlic-bread: the Pinterest pin, version 2, and the Instagram post, version 1".

## Changing an image

Use when the editor wants a change, right after Step 4 or any time later. The plan file `projects/<recipe>/images/crop-plan.json` holds every choice, so change only what was asked, then render only what changed. Every render makes a new **version** of only the images rendered (`v-2`, `v-3`, ... with the photo, crop and text used in its `assets/`); earlier versions stay, and the contact sheet shows the newest of each. Never run `auto` again (it would erase the choices) unless the editor chose "Start over"; then use `--force`.

If the editor named a change but not its new value ("change the title"), ask for it with one question, offering likely values as options. If the editor did not say which image or what, ask with clickable options, in two steps because the tool takes at most 4 options: first a group ("Pinterest images", "Instagram and Facebook", "Website images", "TikTok cover"), then the image in that group, then what is wrong ("The title is hard to read", "The dish is cut off or off-centre", "Use a different photo", "Other"). Use the purpose names, never the role names.

| The editor says | Change in `crop-plan.json` | Then run |
| --- | --- | --- |
| a different title | `title` (for the TikTok cover only: `tiktokTitle`) | `apply <plan> --only=pinterest,story,cover,tiktok-cover` |
| a different category | `category` | `apply <plan> --only=pinterest,story,cover` (add `tiktok-cover` when the title is one word, because then the category is printed there) |
| a different number of seconds | `seconds` | `apply <plan> --only=tiktok-cover` |
| use another photo for one image | that role's `source` and `crop` | `apply <plan> --only=<role>` |
| move or resize the crop of one image | that role's `crop` | `apply <plan> --only=<role>` |
| fix or add an ingredient label | `outputs.ingredient.labels` | `apply <plan> --only=ingredient` |

After rendering, open the changed image, check it, tell the editor which images got a new version (the `version` and `file` in the output; the old version is kept), and ask "Happy with it now?" ("Yes" / "Change something else"). The other images stay as they were. On yes:

- **The editor had not yet approved the images** (the change came from "Happy with these?" in Step 4): this yes is that approval. Go on to Step 5, Step 5b (the question about setting the images in the article) and Step 6, as after a first yes.
- **The images were approved before:** offer the replacement (below) when the changed image is already in the article; when the recipe has an article draft and its images were not set yet, ask the Step 5b question unless this conversation already asked it. Then run Step 6 for the postable images that got a new version, unless this conversation already asked it.

### An image already in the article

Offer this only when the changed image is in the draft: `projects/<recipe>/draft/wordpress.json` lists its role name under `places` (`featured`, `card` or a spot's `images`). Say nothing for any other image. Ask "Replace it in the article draft?" ("Yes, show me" / "Not now"), once for all changed images of a recipe. On yes, follow Step 5b from the preview: the same preview, the same "Add these images to the draft?" and the same `send`. The preview shows the article with the new version. Only an image the skill put there and that is still in the post is replaced; one the editor removed or swapped on WordPress is left alone, and `warnings` says so: tell them. The old file stays in the Media library. When `placed` in the preview is empty there is nothing to send: say why from `warnings` and do not ask.
