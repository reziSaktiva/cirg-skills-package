# Editing rules

How the team cuts raw side and top footage into a reel and a story. The reel rules are taken from the team's ten published reels: nine legacy reels from different kinds of recipe and the Air Fryer Garlic Bread reel. Every reel's timeline is in `reel-examples.md`. The garlic bread reel sets the look: fonts, colours, logo and end card. The story rules are taken the same way from the team's nine published stories, eight legacy stories and the garlic bread story; every story's timeline and script are in `story-examples.md`. The garlic bread story sets the story's look.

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

A separate, tighter cut of the same footage, with the reel's sections in the same order, timed to the approved voice-over. Open the closest story in `story-examples.md` first.

### Length

**30s, never more.** Aim for 29.5 to 30s. The voice-over ends by about 27s, leaving about 3s for the plate and the end card. Three legacy stories run to 31.5 to 35.3s on a silent tail after the voice: that is the thing to avoid.

### Script

The voice-over is the only text that says the steps, so it is written like the stories in `story-examples.md`:

- **Hook**: an opener that makes the viewer stay, with the recipe name in it, then one promise line. Copy the team's strongest openers: "Don't miss this air fryer garlic bread", "Easy way to make banana chips", "Start your day with oatmeal smoothies, and here's the recipe", "Gigi Hadid pasta, a creamy tomato pasta that blew up during 2020". The name alone ("Rosemary chicken.") is the weakest.
- **Steps**: one short instruction per step, in cooking order, starting with the verb ("Cook the fettuccine pasta.", "Sear for 3 minutes per side."). A step whose ingredients the shots show one by one says "Add all the ingredients" ("Mix all the mentioned ingredients."), not the list; a step with only two or three ingredients may name them.
- **Numbers**: the temperature once, in the recipe's unit, when there is a preheat ("Preheat the oven to 400 degrees Fahrenheit."); times and ranges as the recipe writes them ("Roast for 10 to 12 minutes."). Never invent one.
- **Close**: a short line before the end card ("Enjoy!", "Serve warm.", "There you go!").
- **Length**: 55 to 65 words, at about 2.5 words a second, so the voice ends by about 27s. The full recipe goes into 30s by dropping tips, doneness lines and garnish steps, never by talking faster.

### Sections

| Section | Length | Shots |
| --- | --- | --- |
| Hero | 2.5 to 5s | The finished dish from the side camera, 2 or 3 shots: a fork or spoon lifting a bite (often the reel's last shot), a close shot, the garnish going on. Tripod shots stay as filmed; `apply` steadies a hand-held shot by itself. The voice says the hook over it. Swipe into the first step. |
| Preheat | 1 to 2.5s | Only for an appliance with a display or dial: the temperature set, then the time, cropped onto the dial or display. Never the empty oven: if the voice line runs longer than the dial shot, fill it with the ingredients laid out. |
| Steps | the rest | Each step's best 1 or 2 shots, about 1s each: top camera for bowls and pans, side for the stir, the pour, the sear. Ingredients going in: empty bowl, then 0.3 to 0.6s jump cuts. |
| Set the cook | 2.5 to 4.5s | Only for an appliance with a timer: the food in, the time set, a cut to the last seconds and "End", the food coming out. |
| Empty beat | 0.3 to 0.8s | When the footage has one: the empty burner, board or slot. Swipe into the plate. |
| Ending | 2 to 5s | The plate set down or from close, then **the hero's bite shot again** under the end card, when the footage has one, so the story loops back to its first frame. Otherwise the closest plate shot. |

**Time each section to the voice-over.** Each section starts on its words, at most 0.5s before them. Read the word times in `projects/<recipe>/videos/voiceover-<tool>.words.json`, move each section to start there, and let its shots run on to fill a pause before the next sentence. A wait the voice names ("Bake for about 30 minutes") gets the clock (`"style": "clock"`, about 1s) over the shot after the food goes in, as in the reel.

### Text

- **Subtitles** say the steps; no step captions.
- **Labels** (style `label`, never a `prefix`) only on ingredients the voice does not name: the bowl filled under "Add all the ingredients" gets rim labels, or one-at-a-time labels when the bowl does not fit (see "Ingredient labels" above). An ingredient the voice names gets no label. A pasta that names every ingredient has none.
- **End card**: the reel's end card, shortened: two step captions in turn, "For more recipes, visit:" from about 0.5s after the last spoken word for about 1s, then "COOKITREALGOOD.COM" with `"effect": "zoom-out"` to the end, at least 1.5s. Step captions draw in the same place, so the second starts where the first ends.

### Story subtitles

`cirg video voice` writes them from the voice tool's word times, in the team's style: white capitals with a black edge and a soft shadow, low in the picture, up to three words at a time (a new group after a sentence, a comma or a pause), and the word being spoken in yellow. Each word is one caption (`style: "subtitle"`, `highlight`: which word, from 0). Leave them as written; to change a word, change the script and make the voice-over again.

## Sound

- **Reel**: always music, from `assets/music/` (see the skill's Step 7), under the whole reel, and no voice-over. The clips' own sound stays muted; a segment plays it only with `"sound": true`, when the editor asks for it.
- **Story**: always the approved voice-over, from the start, so time the cuts to the spoken steps, and no music.
- **Only when the editor asks** (never offer these): music on the story; a voice-over on the reel (its script, approval and subtitles go as for the story); a story without a voice-over (its steps then go in step captions as on the reel, and it needs music); a reel without music (`"music": false`: it plays the clips' own sound, evened out and kept low).
- **The voice stays clear**: `apply` levels every voice-over to the loudness of phone video and dips the music (and any clip sound) under it whenever it speaks, coming back up in the pauses. Nothing to set; `musicLoudness` still moves the music as a whole.
- **Sound effects**: none for now, in either video. Leave `sfx` empty.

## Picture

### Subject

Every part of a reel or story has a **subject**: the thing the voice (story) or the step (reel) is about at that moment. It is the finished dish, an ingredient going in, how a tool or appliance is used (the dial being set, the tongs flipping), or the food at a stage (on the tray, out of the oven). Name the subject first, write it in the segment's `subject`, then pick the shot and crop that show it. `apply` refuses a segment without one; it does not check what the subject says, so keeping empty shots out is on you.

- **No empty shots**: an empty oven, pan, tray or board has no subject and stays out. The one exception is the short empty beat before the plate (0.3 to 0.8s, `"subject": "empty beat"`).
- **No matching shot**: when no clip shows the subject (no oven dial filmed, say), use the nearest shot that shows food: the ingredients laid out, the bowl, the dish. Tell the editor in one line which line had no matching shot, so they can reshoot or accept it.

### Show the subject clearly

A shot is used only when its subject is:

1. **Big enough**: about a third of the vertical frame or more. If it is smaller, crop tighter, but no narrower than about 480px of a 1080p clip (a tighter crop goes soft).
2. **Sharp**: in focus and without motion blur. Use the sharp moment of the clip.
3. **Not blocked**: not hidden behind a hand, tongs or a glove for most of the shot.
4. **Whole**: not cut off by the frame edge, unless it is a close-up on purpose.
5. **Clear of the text**: in the middle of the frame, not under the subtitles or step text (lower third) or the labels and logo (top).
6. **On screen long enough**: about 0.4s or more, so a pour or a flip is seen happening.

**Crop onto the subject.** Landscape footage is cropped to 9:16 around the centre by default, which keeps only the middle 606px of a 1920x1080 clip. When the subject sits off-centre (an oven's dial at the right edge, a bowl at the left), set the segment's `crop` around it. The last plate shot may slide slowly across the plate: give it a `crop` and a `pan` (where the crop ends), about 300px over 4s.

### No shake

- **Pick the still part of a hand-held clip**: the camera often swings into place over the first half second of a hand-held take. Start the shot after it settles.
- **Steadying is automatic**: before the parts are joined, `apply` checks each shot's raw clip. A tripod shot stays as filmed. A shot whose camera moves (or that says `"steady": true`) is steadied, zooming in only as much as it needs (5 to 15%), and measured again. If it still shakes, `apply` steadies it harder on the steadiest stretch of the same length within 1.5s of the planned one, never across a scene change and never under a rim label (the version's `cut-plan.json` keeps where it ended up; `checkSteadied` lists what to look at on the parts sheet). Its result lists every steadied shot in `steadied` (`shakeBefore`, `shakeAfter`; 20 or less is steady). `"steady": false` keeps a move the editor wants as filmed.
- **No jolts between shots of one view**: two shots from the same camera framed a little apart (the camera nudged between takes, or two crops 100px apart) look like the camera shook at the cut. Cut between them only when the framing is exactly the same (the bowl jump cuts, where only the food changes) or clearly different (much tighter, or another angle). Otherwise use one of the two.
- `apply` lists a shot that still shakes after steadying twice, and every jolt, in each video's `shake`. Fix each in the plan (a stiller part of the clip, another shot, or one shot instead of two) and apply again, unless the move is meant.

`apply` does these to every clip without being asked; nothing to set in the plan:

- **Colour graded**: a little more contrast and colour, light sharpening, and a dark clip brightened towards the others. The machine stays black.
- **Logo**: Cook It Real Good in the top-right corner for the whole video (231px wide, 65px from the right, 61px from the top).
- **Full HD**: 1080x1920, 30fps. A video that comes out another size is refused.
