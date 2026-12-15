# Editing rules

How the team cuts raw side and top footage into a reel and a story. The reel rules are taken from the team's ten published reels: nine legacy reels from different kinds of recipe and the Air Fryer Garlic Bread reel. Every reel's timeline is in `reel-examples.md`. The garlic bread reel sets the look: fonts, colours, logo and end card. The story rules come from the garlic bread story.

## Reel (up to 100s)

### Length

A reel is as long as its recipe needs: about **8s of hero + 3.5s per step caption + the ending**. A 6-step drink runs about 36s and a 22-step pasta about 96s. Work out the target from the approved script, then cut to it. `apply` refuses anything over 100s, so a longer recipe gets tighter steps (fewer seconds each), not a longer video.

### Sections, in order

The kind of recipe decides which sections it has; the order stays the same.

1. **Hero, about 8s**: the finished dish in 2 to 4 close, slow shots from the side camera. The recipe name from 0 to about 2.5s, then a one-line promise from about 4 to 7.5s. A drink or a quick recipe may run up to 12s with one-word beats ("Healthy", "Easy", "Tasty"), each about 1s.
2. **Preheat, 1.5 to 5s**: only for an appliance with a display or dial (air fryer, oven). The side camera on the display: the temperature being set, then the time.
3. **Steps, in cooking order**: one step caption about every 3.5s. One shot shows one action, about 3s on average:
   - Adding ingredients one after another into the same framing: jump cuts of 0.5 to 1.5s each, the hand already out of the picture.
   - Stirring, mixing or blending: the liveliest 1.5 to 3s.
   - A recipe with several parts (pasta, then chicken, then the sauce) shows each part as its own run of steps, in the order they are cooked.
4. **Set the cook, 9 to 12s**: only for an appliance with a timer. The food goes in, the timer is set, then a cut to its last seconds and "End", then the food coming out.
5. **Empty beat, 0.5 to 1.5s**: one still moment between the last cooking shot and the plate: the empty burner after the pan is lifted, the empty board, the empty spot where the basket stood. It tells the viewer the cooking is over.
6. **Ending**: the plated dish from the side camera, then the end card (below):
   - **Savoury mains, 12 to 20s**: the plate, one or two garnish steps ("Sprinkle extra Parmesan", "Add lemon slices"), a serving or teaser line ("Hard not to crave this, right?").
   - **Drinks, desserts and snacks, 5 to 9s**: the result and one closing line ("Put them in a jar and enjoy!").

### Cutting

- **Pick the angle for each action**: the top camera for bowls, boards, pans and blenders seen from above; the side camera for appliance displays, boiling pots, the blender running, pours, stirring close-ups, the hero and the plate. A step may go top, side, then top again when the side view shows the action better.
- **Real speed only**: every clip plays at the speed it was filmed. To make a part shorter, cut a shorter piece: the start of the action and its result, or the best 2 to 3s of it.
- **Skip waits**: show the timer being set, then cut to its last seconds. Over a wait the picture cannot skip (the soak, the bake, the chill), put a clock icon (below).
- **Cut dead moments**: hands out of the picture, fumbling, a second take of the same action, the camera being moved. Keep the single best take of each step. The empty beat before the plate is the one still moment kept on purpose.
- **Start each cut once the subject is there**: check the first picture of every segment, because the contact sheet can show the object a second later than expected. End each cut once the action is done.

### Transitions

Hard cuts everywhere, plus the team's **swipe** in two places: from the hero into the first step, and into the plate (after the empty beat). Set `"transition": "swipe"` on the segment after the cut. The old shot slides out and the new one slides in, each over 0.2s, with a sideways blur.

### Clock icon

A small blue clock with spinning hands, centred, for 1 to 1.5s, over a wait: the soak, the bake, the time in the fridge. It is a caption with `"style": "clock"` and only `start` and `end`. Use it at most twice in a reel.

### Captions

All of them go in `outputs.reel.captions`, timed to the finished reel.

- **Step captions** (style `step`): yellow, lower third, sentence case, no full stop. One idea each, on screen 1.5 to 6s while its action happens, often across 2 or 3 shots. Change a caption a moment after the cut, not exactly on it.
  - **Length**: up to about 45 characters on 2 lines. Only a doneness line ("It's done when it reaches 165°F (74°C) inside") may take 3.
  - **Temperatures**: in both units, the recipe's unit first: "Preheat the air fryer to 180°C (360°F)". Use the same number the display shows when it agrees with the recipe.
  - **Times and amounts of time**: from the recipe ("Cook for 12 mins", "Sear them for 4-5 mins per side").
- **Ingredient labels** (style `label`): white, the ingredient's name only, never an amount. Two kinds, chosen from the footage: rim labels need **a bowl that fits** the vertical picture, narrower than it with its top edge at least about 250px (of 1920) below the top. Judge it on the 9:16 crop, not the landscape sheet: a 1920x1080 clip keeps only its middle 606px. A bowl filmed close from above runs off the sides and gets one-at-a-time labels, over whichever camera shows each ingredient going in best.
  - **A bowl seen from above**: each ingredient's label sits just inside the bowl's rim (`rim`, see `cut-plan.md`) and stays while the next ones join it, so the rim fills up as the bowl does. All of them end together, when the step moves on. Spread them around the top half of the rim, from about -110 to 110 degrees, close enough to read as one ring. Past 6 labels, end the oldest as a new one arrives. A step caption below says where ("In a small bowl"). The verb ("Add"), when there is one, goes on the first label only and stays above the bowl for the whole run (salmon's spice bowl, `salmon-air-fryer-reel-frames.jpg`).
  - **One item at a time**: a pan, a blender, a board or a single item. One label near the top, replaced by the next. Give it a yellow verb above (`prefix`) when the action is a real verb: "Add", "Pour in", "Season with", "Stir in", "Melt it", "Spread a thin layer", "Dredge", "Prepare". No-cook recipes (salads, drinks, chilled desserts) use labels without a verb.
- **Where text goes**: a label needs a free top of the picture (a bowl or a pan from above); over a machine's display, use a step caption instead. Keep text out of the top-right corner, where the logo is.

### Wording

You draft every line in the approved script; the editor approves it before the footage is touched. The tone is a friendly home cook talking to a friend: short, warm, a little playful. Copy the shape of the lines in `reel-examples.md`:

| Line | Examples |
| --- | --- |
| Recipe name | "Homemade Chicken Alfredo Pasta", "Creamy Mango Pudding" |
| Promise | "Creamy, cozy, always hits the spot", "Smooth, sweet vibes in every bite" |
| Place | "In a large skillet", "In a small bowl", "A frying pan, medium heat" |
| Action and result | "Cook until golden & fully cooked through", "Stir until gelatin fully melts" |
| Tip | "If too thick, add the reserved water", "Too sour, add sugar" |
| Teaser and closing | "I bet you'll want to try it", "Seriously yummy", "Dig in!" |

Never invent amounts, temperatures or times: use the recipe, or what the machine's display shows in the footage.

### End card

The last 4 to 7s, over the last plate shot: two step captions in turn, "For more recipes,\nvisit our website" for 2 to 3s, then "COOKITREALGOOD.COM" for the rest with `"effect": "zoom-out"`.

## Story (up to 30s)

A separate, tighter cut with the same sections, copied from the team's garlic bread story. Aim for 29.5 to 29.95s; never over 30s.

| Section | Team's story | Shots |
| --- | --- | --- |
| Hero | 0 to 4.5s | A hand taking a slice (crop sliding with the hand, `pan`), a close slice, then the hand-held plate shots (`steady`, cropped tight, one moving across the plate with `pan`), each 0.4 to 1.7s |
| Preheat | 4.5 to 9s | The display, three jump cuts: temperature set, time set, the time showing |
| Ingredients | 9 to 12.5s | Empty bowl, then one ingredient per cut, 0.5 to 0.7s each, each with its label |
| Stir | 12.5 to 14.4s | The top camera, then a side shot of the mixture coming together |
| Spread | 14.4 to 19s | Empty board, bare slice (label "Slices of French bread"), the spreading, the covered slice |
| Basket | 19 to 22.4s | Four 0.5s jump cuts as the basket fills, then the basket pushed in |
| Set the cook | 22.4 to 26.3s | The display: temperature, then the time and Start |
| Ending | 26.3 to 30s | The plate from two or three angles, the crop sliding slowly; the end card on top |

**Time each section to the voice-over.** The team starts a section a little before its words are spoken: preheat 0.5s before "Preheating", ingredients 1s before "Add", stir 0.5s before "Stir", spread 0.1s before "Spread", basket on "Place", set the cook and the ending on their words. Read the word times in `projects/<recipe>/videos/voiceover-<tool>.words.json`, move each section to start there, and stretch or shorten its shots to fill the gap to the next section (a display section keeps its shots and changes only the last one).

Labels (style `label`, no `prefix`) go on the ingredient shots and the bare slice, as in the reel. No step captions: the subtitles say the steps. The end card is one step caption, "For more recipes, visit:\nCOOKITREALGOOD.COM", from 0.2s after the last spoken word (or 1s into the ending) to the end.

### Story subtitles

`cirg video voice` writes them from the voice tool's word times, in the team's style: white capitals with a black edge and a soft shadow, low in the picture, up to three words at a time (a new group after a sentence, a comma or a pause), and the word being spoken in yellow. Each word is one caption (`style: "subtitle"`, `highlight`: which word, from 0). Leave them as written; to change a word, change the script and make the voice-over again.

## Sound

- **Reel**: music only, from `assets/music/` (see the skill's Step 7), under the whole reel. The clips' own sound stays muted; a segment plays it only with `"sound": true`, when the editor asks for it.
- **Story**: the approved voice-over plays from the start, so time the cuts to the spoken steps. Music only if the editor asks, quiet under the voice.
- **Sound effects**: none for now, in either video. Leave `sfx` empty.

## Picture

- **Steady only the hand-held shots**: the team steadies its hand-held hero shots of the finished dish (set `"steady": true` on those segments; it zooms in 8%) and leaves every tripod shot as filmed.
- **Crop like the team**: tripod shots use the default centre crop. A hero shot may be cropped off-centre or tighter to frame the best part of the dish. The last plate shot may slide slowly across the plate: give it a `crop` and a `pan` (where the crop ends), about 300px over 4s.
- **Framing**: footage that is not vertical is cropped to 9:16 around the centre. If the food or the hands would be cut off, set a `crop` on that segment around them.

`apply` does these to every clip without being asked; nothing to set in the plan:

- **Colour graded**: a little more contrast and colour, light sharpening, and a dark clip brightened towards the others. The machine stays black.
- **Logo**: Cook It Real Good in the top-right corner for the whole video (231px wide, 65px from the right, 61px from the top).
- **Full HD**: 1080x1920, 30fps. A video that comes out another size is refused.
