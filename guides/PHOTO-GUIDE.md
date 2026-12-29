# Photo guide

From your photos the agent makes eight images. Each image needs a certain kind of photo, so shoot all four kinds for every recipe.

## The four photos to take

| Photo | What it looks like | Makes |
| --- | --- | --- |
| Close-up | The finished dish filling most of the frame | Pinterest pin, Pinterest hidden, Instagram story, Instagram post, Facebook cover |
| Wide shot | The dish with plenty of space around it | TikTok cover |
| Side view | The dish from the side | Blog featured |
| Flat lay | Ingredients laid out from above, each one separate | Ingredient |

## The eight images

| Image name (internal) | Size (pixels) | Used as | Text on it |
| --- | --- | --- | --- |
| pinterest | 1000x1500 | Pinterest pin | Title, category line, website |
| pinterest-hidden | 1080x1080 | Pinterest hidden | Website only |
| story | 1080x1920 | Instagram story | Title, category line |
| instagram-post | 1080x1080 | Instagram post | None |
| tiktok-cover | 1080x1920 | TikTok cover | Recipe name and "N seconds recipe with" box and logo |
| featured | 1024x683 | Blog featured | None |
| ingredient | 1922x1281 | Ingredient | A label on each ingredient |
| cover | 720x960 | Facebook cover | Title, category line, website |

Sizes come from `skills/cirg-image-edit/references/formats.md`.

## Shooting tips

- Sharp and well lit beats fancy. Blurry, dark or cluttered photos are rejected.
- Leave calm space at the top of close-ups: the title goes there. Keep the bottom tenth free of important detail on the Pinterest pin and Facebook cover (the website goes there).
- A darker or blurred background behind the top works better than a white plate, because the title is white.
- In the flat lay, keep every ingredient separate with space around it so each label can sit beside it.
- Never edit or repaint the food. The agent only crops and adds text and the logo.

## Folder layout

Put each recipe's photos in its own folder in `footage/`, named after the focus keyword: `footage/air-fryer-garlic-bread/`. Several recipes: one folder each, side by side in `footage/`. Then say "make the images for this recipe" (or give another folder if your photos are elsewhere). That is all it needs: it picks the photos and makes everything, then shows you one sheet with all the images and asks if you are happy.

**Step photos** (for the article): put your photos of the cooking steps in a `steps` folder inside the recipe's folder, `footage/<recipe>/steps/`. When the images go into the article draft, the agent matches each photo to its step, resizes it to 1920x1080 without text and shows you the preview. Name them in the order they were taken, so several photos of one step stay in order. A photo that fits no step is left out and named.

**Setting the images in the article:** after you approve the images, say yes to "Do you want to set these images in the article?" (or ask later, "set the images in the article"). You see the article with its photos on your computer first, can move, swap or remove any of them in your own words, and only your yes adds them to the WordPress draft. Details in `START-HERE.md`.

Each image goes to its own folder, `output/<recipe>/images/<image>/v-1/`, with the photo, crop and text that made it in `assets/`. When you ask for a change, only the changed image gets a new version (`v-2`, `v-3`, ...) and the old one is kept. `output/<recipe>/images/contact-sheet.jpg` shows the newest of all eight side by side. Your photos in `footage/` are never changed.

## Making only some images, or changing one

You do not have to make all eight every time. Say what you want in plain words:

| You say | What happens |
| --- | --- |
| "make the images for this folder" | All eight images for one recipe, or for every recipe folder inside. |
| "make just the Facebook cover and the ingredient image for this folder" | Only those images are made. |
| "change the title on the Pinterest image to ..." | Only the images that show the title are made again. |
| "use a different photo for the Instagram story" | Only the Instagram story is made again. |
| "the TikTok video takes 45 seconds" | Only the TikTok cover is made again. The cover says 30 seconds until you tell it otherwise. |

Your earlier choices are kept, so a change never starts the whole recipe over. If you want to start over from scratch, say "start over".

## If the agent asks you questions

It only asks for what it cannot find: the folder, a missing title or category, or the ingredient list. It asks one question at a time; click an answer or say it in your own words. After the images are made it asks "Happy with these?". If not, say which image and what to change. If the recipe has an article draft, it then offers to set the images in the article.
