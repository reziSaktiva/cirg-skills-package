---
name: cirg-image-edit
description: Turn an editor's recipe photos into the eight branded Cook It Real Good images (pinterest, pinterest hidden, story, instagram post, tiktok cover, featured, ingredient, cover), for one recipe, a whole folder of recipes, one image type only, or changes to images already made. Use when an editor sends a folder of photos and asks for the social and website images, or asks to change one of them.
---

# CIRG Image Edit

The user is a content editor, not a developer: plain English, no raw JSON, command output or tool names unless asked; explain any problem in one sentence with what to do. You look at the photos, choose the best one for each image and where to crop it. The `cirg images` command does the cropping, text and logo exactly the same way every time. You never edit the original photos, never repaint or add anything to the food, and never upload anything.

## Files

| File | Use |
| --- | --- |
| `references/formats.md` | The eight images: size, which kind of photo, what text and overlay each has. |
| `references/crop-plan.md` | The `crop-plan.json` format and every field. |
| `assets/` | Brand fonts, logo and overlay patterns. The command reads them; you never edit them. |

## Asking questions

Ask one question per message, then stop and wait. Never put two questions in one message. Give 2 to 4 numbered options with the recommended one first, marked "(Recommended)", and say "Reply with the number, or tell me in your own words." Use clickable options only if the app has them. Say in one sentence why you ask. Skip any question already answered.

When you are unsure what the editor wants, or a step cannot go on, do not guess: ask. After 3 questions in a row, stop asking and offer "Run it with my best guess?". Ask when any of these is true:

- No photo folder was given, or no photos were found in it.
- The request could mean more than one mode (see below).
- The plan result lists something in `needsInput` (ask about exactly those items, one at a time, in the order listed; an item marked `optional` can be skipped).
- A plan for this recipe already exists and the editor has not said whether to change it or start over.
- No photo suits a role (say which, and ask whether to skip it or use a different photo).

## Step 0. Pick the mode

Decide from the editor's words and from whether `results/images/<recipe>/crop-plan.json` already exists. If it is still unclear, ask: "What would you like to do? 1. Make all eight images for new photos (Recommended) 2. Make only some of the images 3. Change images I already made."

| Mode | When | Do |
| --- | --- |
| New run | A photo folder with one recipe, no plan yet. | Steps 1 to 7. |
| Bulk run | A folder with one subfolder per recipe. | Steps 1 to 7, one table and one question set for all recipes. |
| Some images only | "just the cover", "only the ingredient image". | Steps 1 to 5 for those images only, then render with `--only=<role,role>`. Report only those. |
| Edit | Images exist and the editor wants a change. | Go to "Editing an existing run". Never run `plan` again. |

## Step 1. Preflight

Start with: "I'll look at your photos, pick the best one for each image, show you my choices, then make the images." If the editor has not named a photo folder yet, ask for it as the only question.

Run `npx --no-install cirg check cirg-image-edit`. If `fonts.missing` is not empty, stop and say the brand fonts are missing from the install: they should run the install command again in this folder (`init`), and tell the team lead if it still fails. For any other problem, point them to `guides/TROUBLESHOOTING.md`.

## Step 2. Plan and ask

Run `npx --no-install cirg images plan <folder>`. It writes `results/images/<recipe>/crop-plan.json` for each recipe (format in `references/crop-plan.md`) and fills title, category and ingredients from `drafts/<slug>.json` when a draft exists.

Read `needsInput` in the result and ask about each item, one question at a time:

- `mixed-folder`: the folder holds photos and also recipe subfolders. Ask which to use: the loose photos as one recipe, or the subfolders as separate recipes.
- `title`, `category`: ask for it for that recipe. The category is one word like Desserts or Dinner.
- `ingredients`: optional. Ask for the ingredient list only if an ingredient image will be made.

Also ask once per run how many seconds the video recipe takes (default 30), and put the answer in `seconds` for every recipe. Skip it when the tiktok cover is not being made.

If the command says a crop plan already exists, that recipe was done before: ask whether to change it (use Edit mode) or start over (`--force`).

## Step 3. Look and choose

Open every photo in the recipe's folder and name its kind: close-up, wide shot, side view or flat lay (`references/formats.md`). Pick the sharpest, best-lit photo of each kind for the roles that need it. Reject blurry, dark, or cluttered photos. If a role has no suitable photo, leave its `source` as null and say so; never stretch a wrong kind of photo to fill it.

Crop each role so the text has room, in source-photo pixels (`crop`):

- pinterest, story, cover: keep the top third calm (title goes there) and the dish in the middle; for pinterest and cover keep the bottom 10% free of important detail (website goes there).
- pinterest-hidden: dish in the middle; bottom 15% free.
- tiktok-cover: a white box covers the middle 77% of the width and 29% of the height. Put the dish so the box hides as little as possible, or sits on plain background.
- instagram-post, featured: no text; centre the dish.
- cover and pinterest white text needs a darker or blurred area behind the title; prefer a crop where the top is the background, not a white plate.

Show the editor one table per run before rendering: recipe, role, chosen photo file. In a bulk run, one table for all recipes. Ask: "Render these?" and change what they correct.

## Step 4. Ingredient labels

Only when the ingredient image is being made. Write `labels`: one per ingredient visible, text the short common name (1 to 3 words, "Plain Flour", not "plain flour, sifted"), plus `x`,`y` the label's centre in the 1922x1281 output. Place each label just above or beside its item, never over it, never overlapping another label or leaving the image.

Then render only this image: `npx --no-install cirg images apply <plan> --only=ingredient`. Open `ingredient.jpg`, fix any label that overlaps something or sits far from its item, and render again until it is clean. This is the only image with a check before the final render. If the labels cannot be made clean after 3 tries, render the other images anyway and tell the editor the ingredient image needs a look.

## Step 5. Render

Run `npx --no-install cirg images apply <plan or results/images>`, adding `--only=<role,role>` in "some images only" mode. It writes `results/images/<recipe>/<role>.jpg` and `contact-sheet.jpg`. The command checks every image itself and lists `warnings` (with a plain-English `message`) on any image that has a problem: `small-photo` (the crop is small, so it looks soft), `text-shrunk` (a long title or category was shrunk a lot), `text-on-bright` (white text on a bright area). Fix each warning before you report: crop so the text sits on a darker or blurrier area, use a larger photo or a wider crop, or ask the editor for a shorter title. Then open the contact sheet and check that nothing important is cut off. Fix a single image by editing its `crop` and running again with `--only=<role>`. If a warning cannot be fixed, tell the editor which image and why in one sentence.

If a role fails, the result says why in `failed`; fix the plan and run again.

## Step 6. Report

Tell the editor where the folder is, which roles were made, and any role left out and why. In a bulk run, a short list per recipe.

## Editing an existing run

Use when images already exist and the editor wants a change. The plan file `results/images/<recipe>/crop-plan.json` holds every choice, so change only what was asked, then render only what changed. Never run `plan` again (it would erase the choices) unless the editor says to start over; then use `--force`.

| The editor says | Change in `crop-plan.json` | Then run |
| --- | --- | --- |
| a different title | `title` (for the tiktok cover only: `tiktokTitle`) | `apply <plan> --only=pinterest,story,cover,tiktok-cover` |
| a different category | `category` | `apply <plan> --only=pinterest,story,cover` |
| a different number of seconds | `seconds` | `apply <plan> --only=tiktok-cover` |
| use another photo for one image | that role's `source` and `crop` | `apply <plan> --only=<role>` |
| move or resize the crop of one image | that role's `crop` | `apply <plan> --only=<role>` |
| fix or add an ingredient label | `outputs.ingredient.labels` | `apply <plan> --only=ingredient` |

Ask for the missing detail with one question (for example "What should the new title be?"). If the request is vague ("make the cover better"), look at the current image first and ask what is wrong: 1. The title is hard to read 2. The dish is cut off or off-centre 3. Use a different photo. After rendering, open the changed image, check it, and tell the editor which files changed. The other images stay as they were.
