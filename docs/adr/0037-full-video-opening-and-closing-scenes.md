# 0037. The full video opens with a title box and closes with a branded scene

Status: accepted (amends ADR 0031 and 0029, which left the title, logo and end card out)

The team chose its Beef Stir Fry YouTube video (`Downloads/Beef Stir Fry_Youtube.mp4`, measured 2026-12-23 at 1920x1080) as the model for how a full video begins and ends. Every full video now has an opening scene, a closing scene and the logo, without asking the editor. Only these three are taken from that video: its short centred captions are not, and 0031's captions stay.

- **Drawn over the hero shots, not clips added at either end.** The video gets no longer, and the dish is on screen from the first frame. The complete video and the video without sounds show the same scenes.
- **Opening scene.** The recipe name in black capitals (cap height 78 px; round letters reach about 80) on a `#FDDFF8` box in the centre, 220 px high for one line, 65 px of space each side of the text. It appears 0.25 s in and goes at the first cut. A long name takes two lines. The box is drawn for each video because its width follows the name; the name is in the script, so approving the script approves it.
- **Logo** top right for the whole video, 226 px wide, 34 px from the right edge and 22 px from the top. Captions end at x 1610, left of it.
- **Closing scene**, about the last 12 s, over the final hero: the like, subscribe, get notified and share card (left, about 3 s), then @cookitrealgood and facebook.com/cookitrealgood (lower left, about 3 s), then "For more recipes, visit: COOKITREALGOOD.COM" (centre, the last 3 s) while the picture darkens to about half. The model shows the website for 2 s, too short to read an address. The card and the social names never change, so they are fixed picture files in the package.
- **Simple movement.** The card pops in, the social names slide in from the left, the website fades in. The model's icon-by-icon animation is left out.
- **The garnish caption ends before the closing scene starts.** No caption shows during it.
- **Older full videos are left alone.** One gets both scenes when the editor next asks for a change, as a new `v-N`.

## Considered Options

- The closing of the team's earlier examples (the dish blurred under "Follow us for more recipes and visit cookitrealgood.com"): simpler, but it would not match the new opening.
- A ready-made intro and outro clip: nothing to draw, but the recipe name changes every time, and it would put a delay before the food.
- Asking the editor each time: one more question for a choice the team wants the same on every video.
