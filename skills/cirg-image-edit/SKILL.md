---
name: cirg-image-edit
description: Turn an editor's recipe photos into the eight branded Cook It Real Good images (pinterest, pinterest hidden, story, instagram post, tiktok cover, featured, ingredient, cover), one recipe or a whole folder of recipes. Use when an editor sends a folder of photos and asks for the social and website images.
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

One question per message, then wait. Use clickable single-choice options if the app has them (2-4 options, recommended first, marked "(Recommended)"); otherwise numbered options and "Reply with the number." Say in one sentence why you ask. Skip any question already answered.

## Step 1. Preflight

Start with: "I'll look at your photos, pick the best one for each image, show you my choices, then make all eight images." If the editor has not named a photo folder yet, ask for it as the only question.

Run `npx --no-install cirg check cirg-image-edit`. If `fonts.missing` is not empty, stop and say the brand fonts are missing from the install: they should run the install command again in this folder (`init`), and tell the team lead if it still fails. For any other problem, point them to `guides/TROUBLESHOOTING.md`.

## Step 2. What you need

- The folder of photos. One recipe: photos directly inside. Several recipes: one subfolder per recipe, named after the recipe.
- Per recipe: title, category and ingredient list. `npx --no-install cirg images plan <folder>` fills them from `drafts/<slug>.json` when a draft exists. Ask only for what is still empty (`titleKnown`, `categoryKnown`, `ingredients` in its result). The category is one word like Desserts or Dinner.
- Once per run: how many seconds the video recipe takes (default 30). Ask in one question. Put the answer in `seconds` for every recipe.

## Step 3. Plan

Run `npx --no-install cirg images plan <folder>`. It writes `results/images/<recipe>/crop-plan.json` for each recipe. Fill it as the next steps say (format in `references/crop-plan.md`).

## Step 4. Look and choose

Open every photo in the recipe's folder and name its kind: close-up, wide shot, side view or flat lay (`references/formats.md`). Pick the sharpest, best-lit photo of each kind for the roles that need it. Reject blurry, dark, or cluttered photos. If a role has no suitable photo, leave its `source` as null and say so; never stretch a wrong kind of photo to fill it.

Crop each role so the text has room, in source-photo pixels (`crop`):

- pinterest, story, cover: keep the top third calm (title goes there) and the dish in the middle; for pinterest and cover keep the bottom 10% free of important detail (website goes there).
- pinterest-hidden: dish in the middle; bottom 15% free.
- tiktok-cover: a white box covers the middle 77% of the width and 29% of the height. Put the dish so the box hides as little as possible, or sits on plain background.
- instagram-post, featured: no text; centre the dish.
- cover and pinterest white text needs a darker or blurred area behind the title; prefer a crop where the top is the background, not a white plate.

Show the editor one table per run before rendering: recipe, role, chosen photo file. In a bulk run, one table for all recipes. Ask: "Render these?" and change what they correct.

## Step 5. Ingredient labels

For the ingredient photo, write `labels`: one per ingredient visible, text the short common name (1 to 3 words, "Plain Flour", not "plain flour, sifted"), plus `x`,`y` the label's centre in the 1922x1281 output. Place each label just above or beside its item, never over it, never overlapping another label or leaving the image.

Then render only this image: `npx --no-install cirg images apply <plan> --only=ingredient`. Open `ingredient.jpg`, fix any label that overlaps something or sits far from its item, and render again until it is clean. This is the only image with a check before the final render.

## Step 6. Render

Run `npx --no-install cirg images apply <plan or results/images>`. It writes `results/images/<recipe>/<role>.jpg` and `contact-sheet.jpg`. The command checks every image itself and lists `warnings` (with a plain-English `message`) on any image that has a problem: `small-photo` (the crop is small, so it looks soft), `text-shrunk` (a long title or category was shrunk a lot), `text-on-bright` (white text on a bright area). Fix each warning before you report: crop so the text sits on a darker or blurrier area, use a larger photo or a wider crop, or ask the editor for a shorter title. Then open the contact sheet and check that nothing important is cut off. Fix a single image by editing its `crop` and running again with `--only=<role>`. If a warning cannot be fixed, tell the editor which image and why in one sentence.

If a role fails, the result says why in `failed`; fix the plan and run again.

## Step 7. Report

Tell the editor where the folder is, which roles were made, and any role left out and why. In a bulk run, a short list per recipe.
