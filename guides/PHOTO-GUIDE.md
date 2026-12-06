# Photo guide

From your photos the agent makes eight images. Each image needs a certain kind of photo, so shoot all four kinds for every recipe.

## The four photos to take

| Photo | What it looks like | Makes |
| --- | --- | --- |
| Close-up | The finished dish filling most of the frame | pinterest, pinterest-hidden, story, instagram-post, cover |
| Wide shot | The dish with plenty of space around it | tiktok-cover |
| Side view | The dish from the side | featured |
| Flat lay | Ingredients laid out from above, each one separate | ingredient |

## The eight images

| Image | Size (pixels) | Text on it |
| --- | --- | --- |
| pinterest | 1000x1500 | Title, category line, website |
| pinterest-hidden | 1080x1080 | Website only |
| story | 1080x1920 | Title, category line |
| instagram-post | 1080x1080 | None |
| tiktok-cover | 1080x1920 | Recipe name and "N seconds recipe with" box and logo |
| featured | 1024x683 | None |
| ingredient | 1922x1281 | A label on each ingredient |
| cover | 720x960 | Title, category line, website |

Sizes come from `skills/cirg-image-edit/references/formats.md`.

## Shooting tips

- Sharp and well lit beats fancy. Blurry, dark or cluttered photos are rejected.
- Leave calm space at the top of close-ups: the title goes there. Keep the bottom tenth free of important detail on pinterest and cover (the website goes there).
- A darker or blurred background behind the top works better than a white plate, because the title is white.
- In the flat lay, keep every ingredient separate with space around it so each label can sit beside it.
- Never edit or repaint the food. The agent only crops and adds text and the logo.

## Folder layout

One recipe: put the photos directly in a folder. Several recipes: one subfolder per recipe, named after the recipe, inside one parent folder. Then say "make the images for this folder of photos" and give the folder.

Output goes to `results/images/<recipe>/`, with a `contact-sheet.jpg` showing all eight images side by side.

## Making only some images, or changing one

You do not have to make all eight every time. Say what you want in plain words:

| You say | What happens |
| --- | --- |
| "make the images for this folder" | All eight images for one recipe, or for every recipe folder inside. |
| "make just the cover and the ingredient image for this folder" | Only those images are made. |
| "change the title on the Pinterest image to ..." | Only the images that show the title are made again. |
| "use a different photo for the story image" | Only the story image is made again. |
| "the tiktok video takes 45 seconds" | Only the tiktok cover is made again. |

Your earlier choices are kept, so a change never starts the whole recipe over. If you want to start over from scratch, say "start over".

## If the agent asks you questions

It asks one question at a time, with numbered answers. Reply with the number, or say it in your own words. If it asks you three questions in a row, it will offer to go ahead with its best guess; say yes if you are happy with that, and ask for changes afterwards.
