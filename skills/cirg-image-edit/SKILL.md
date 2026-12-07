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

Ask one question per message, then stop and wait. Never put two questions in one message. Always ask with your question tool (for example `AskUserQuestion`): 2 to 4 clickable options with the recommended one first, marked "(Recommended)", so the editor clicks instead of typing. Typing is only for the tool's "Other" choice. When the answer is a name or number (a title, a category, seconds), offer likely values as the options (for a title, first the title from the recipe draft or printed on the photos if there is one, otherwise 2 to 3 wordings that match the dish, labelled as suggestions to check and never marked "(Recommended)"; for a category, the usual ones such as Desserts, Dinner, Breakfast; for seconds, 30 first) and let "Other" take anything else. Only if you have no question tool, use numbered options and say "Reply with the number." Say in one sentence why you ask. Skip any question already answered.

When you are unsure what the editor wants, or a step cannot go on, do not guess: ask. After 3 questions in a row, stop asking and offer "Run it with my best guess?", except for required facts (`title`, `category`, `mixed-folder`): nothing can be rendered without them, so keep asking, and in a bulk run ask one clickable question per recipe (or use the tool's multi-question form, up to four recipes at a time), not one typed table. Ask when any of these is true:

- No photo folder was given, or no photos were found in it.
- The request could mean more than one mode (see below).
- The plan result lists something in `needsInput` (ask about exactly those items, one at a time, in the order listed; an item marked `optional` can be skipped).
- A plan for this recipe already exists and the editor has not said whether to change it or start over.
- No photo suits a role (say which, and ask whether to skip it or use a different photo).

## Step 0. Pick the mode

Decide from the editor's words and from whether `results/images/<recipe>/crop-plan.json` already exists. If it is still unclear, ask "What would you like to do?" with clickable options: "Make all eight images for new photos" (Recommended), "Make only some of the images", "Change images I already made".

| Mode | When | Do |
| --- | --- |
| New run | A photo folder with one recipe, no plan yet. | Steps 1 to 6. |
| Bulk run | A folder with one subfolder per recipe. | Steps 1 to 6, one table and one question set for all recipes. |
| Some images only | "just the cover", "only the ingredient image". | Steps 1 to 5 for those images only, then render with `--only=<role,role>`. Report only those. |
| Edit | Images exist and the editor wants a change. | Go to "Editing an existing run". Never run `plan` again. |

## Step 1. Preflight

Start with: "I'll look at your photos, pick the best one for each image, show you my choices, then make the images." If the editor has not named a photo folder yet, ask for it as the only question (offer only folders that contain image files as options, never `guides`, `results`, `node_modules` or hidden folders, plus "Other" for a path).

Run `npm run cirg:check cirg-image-edit`. If `fonts.missing` is not empty, stop and say the brand fonts are missing from the install: they should run the install command again in this folder (`init`), and tell the team lead if it still fails. For any other problem, point them to `guides/TROUBLESHOOTING.md`.

## Step 2. Plan, pick and ask

Run `npm run cirg:images -- auto <folder>` (the `--` is needed so npm passes flags such as `--force` and `--only` on to cirg). It makes the crop plan, picks a photo and crop centre for each image from sharpness and where the detail is, and renders straight away when nothing is missing. It fills title, category and ingredients from `results/drafts/<slug>.json` when a draft exists.

Read `needsInput` in the result. If it lists anything that is not optional, nothing was rendered: ask about each item, one question at a time, then run the same command again with `--force` and the answers as flags (one recipe at a time): `--title="Chocolate Cake" --category=Desserts --seconds=30 --ingredients="Flour,Eggs"`.

- `mixed-folder`: the folder holds photos and also recipe subfolders. Ask which to use. Loose photos as one recipe: run again with `--force --loose-only`. Subfolders as separate recipes: run `auto` on each subfolder path.
- `title`, `category`: ask for it for that recipe. The category is one word like Desserts or Dinner.
- `ingredients`: optional. Ask for the ingredient list only if an ingredient image will be made.

Also ask once per run how many seconds the video recipe takes (default 30), unless the tiktok cover is not being made. In a bulk run the flags do not work: put the answers in each recipe's `crop-plan.json` instead (format in `references/crop-plan.md`) and run `apply results/images`.

If the command says a crop plan already exists, that recipe was done before: ask whether to change it (use Edit mode) or start over (`--force`).

`auto` cannot tell a close-up from a flat lay, so check its photo choices (Step 3).

## Step 3. Check and correct the choices

Open `contact-sheet.jpg` (the finished images) and look at the original photos in the folder. Name each photo's kind: close-up, wide shot, side view or flat lay (`references/formats.md`). Reject blurry, dark or cluttered photos. If a role has no suitable photo, say so; never stretch a wrong kind of photo to fill it.

If a choice is wrong, run `auto` again with `--force` and name the photos: `--close-up=a.jpg --wide=b.jpg --side=c.jpg --flat=d.jpg` (one recipe at a time; add the title flags again if there is no draft). To fix only one image, edit that role's `source` or `crop` in `crop-plan.json` and run `apply <plan> --only=<role>`.

Crop rules, when you set a `crop` yourself (source-photo pixels):

- pinterest, story, cover: keep the top third calm (title goes there) and the dish in the middle; for pinterest and cover keep the bottom 10% free of important detail (website goes there).
- pinterest-hidden: dish in the middle; bottom 15% free.
- tiktok-cover: a white box covers the middle 77% of the width and 29% of the height. Put the dish so the box hides as little as possible, or sits on plain background.
- instagram-post, featured: no text; centre the dish.
- cover and pinterest white text needs a darker or blurred area behind the title; prefer a crop where the top is the background, not a white plate.

Show the editor one table per run: recipe, role, chosen photo file. In a bulk run, one table for all recipes. Ask "Happy with these?" with clickable options ("Yes, make them" (Recommended) and "I want to change something"); on the second, ask which role to change in two steps because the tool takes at most 4 options (first a group such as "Pinterest images", "Instagram and story", "Website images", then the role in that group; "Other" takes anything else), and change what they correct.

## Step 4. Ingredient labels

Only when the ingredient image is being made. `auto` never renders it, because it needs labels; it only suggests a photo as `ingredientCandidate` (check that it really is the flat lay of separate ingredients). Set `outputs.ingredient.source` to that photo in `crop-plan.json`, then write `labels`: one per ingredient visible, text the short common name (1 to 3 words, "Plain Flour", not "plain flour, sifted"), plus `x`,`y` the label's centre in the 1922x1281 output. Place each label just above or beside its item, never over it, never overlapping another label or leaving the image.

Then render only this image: `npm run cirg:images -- apply <plan> --only=ingredient`. Open `ingredient.jpg`, fix any label that overlaps something or sits far from its item, and render again until it is clean. This is the only image with a check before the final render. If the labels cannot be made clean after 3 tries, render the other images anyway and tell the editor the ingredient image needs a look.

## Step 5. Render

`auto` already rendered everything except the ingredient image. Use `npm run cirg:images -- apply <plan or results/images>` for the rest: after hand edits, and with `--only=<role,role>` in "some images only" mode. It writes `results/images/<recipe>/<role>.jpg` and `contact-sheet.jpg`. The command checks every image itself and lists `warnings` (with a plain-English `message`) on any image that has a problem: `small-photo` (the crop is small, so it looks soft), `text-shrunk` (a long title or category was shrunk a lot), `text-on-bright` (white text on a bright area). Fix each warning before you report: crop so the text sits on a darker or blurrier area, use a larger photo or a wider crop, or ask the editor for a shorter title. Then open the contact sheet and check that nothing important is cut off. Fix a single image by editing its `crop` and running again with `--only=<role>`. If a warning cannot be fixed, tell the editor which image and why in one sentence.

If a role fails, the result says why in `failed`; fix the plan and run again.

## Step 6. Report

Tell the editor where the folder is, which roles were made, and any role left out and why. In a bulk run, a short list per recipe.

## Editing an existing run

Use when images already exist and the editor wants a change. The plan file `results/images/<recipe>/crop-plan.json` holds every choice, so change only what was asked, then render only what changed. Never run `plan` again (it would erase the choices) unless the editor says to start over; then use `--force`.

| The editor says | Change in `crop-plan.json` | Then run |
| --- | --- | --- |
| a different title | `title` (for the tiktok cover only: `tiktokTitle`) | `apply <plan> --only=pinterest,story,cover,tiktok-cover` |
| a different category | `category` | `apply <plan> --only=pinterest,story,cover` (add `tiktok-cover` when the title is one word, because then the category is printed there) |
| a different number of seconds | `seconds` | `apply <plan> --only=tiktok-cover` |
| use another photo for one image | that role's `source` and `crop` | `apply <plan> --only=<role>` |
| move or resize the crop of one image | that role's `crop` | `apply <plan> --only=<role>` |
| fix or add an ingredient label | `outputs.ingredient.labels` | `apply <plan> --only=ingredient` |

Ask for the missing detail with one question (for example "What should the new title be?"). If the request is vague ("make the cover better"), look at the current image first and ask what is wrong: 1. The title is hard to read 2. The dish is cut off or off-centre 3. Use a different photo. After rendering, open the changed image, check it, and tell the editor which files changed. The other images stay as they were.
