# Editing rules

Taken from the team's finished Air Fryer Garlic Bread videos (reel with captions and sound effects, 59s; story with voice-over, 30s; both in `references/examples/` with a frame sheet each), compared second by second with the first silent version. Both open on the finished dish, show the air fryer being preheated, then run through the recipe steps in cooking order, and end on the plated dish.

## Order of a recipe video

1. **Hero**: the finished dish, from a few angles, close and slow. Reel 8s (three shots, cuts at about 1.5s, 3s and 8s); story 4 to 5s (a hand taking a slice, then a close plate shot).
2. **Preheat**: the machine's display: set the temperature, then the preheat time and the first seconds counting down. Reel about 6s; story about 5s. Use the side camera.
3. **Ingredients into the bowl**: one ingredient per cut, about 1 to 1.5s each: empty bowl, butter, herbs or garlic, pepper, cheese. Use the top camera.
4. **Stir**: the mixture coming together. Reel about 3s (the liveliest 3s of stirring); story about 1s.
5. **Prepare the food**: the bare slice on the board, then spreading. Reel about 10s: the top camera for the slice, a side camera shot of the spoon covering the surface, then the top camera again. Story about 5s.
6. **Place in the machine**: slices going into the basket, then the basket being pushed in. Reel about 6s; story about 4s.
7. **Set the cook**: the display: temperature, then a few seconds of the time counting down, then the finished timer ("End"). Reel about 11s; story about 4s. Use the side camera.
8. **End on the plate**: the plated dish, then a hand taking a slice. Reel about 8 to 9s; story about 2 to 3s.

The recipe changes what the steps are, not the order of the sections: preheat comes before the cooking prep, and the cook timer comes after the food is in the machine.

**Sections 2 (preheat) and 7 (set the cook) apply only when the recipe uses an appliance with a display** (air fryer, oven, multicooker). For a recipe without one (no-bake, stovetop, cold dishes) leave them out and give their time to the steps that are shown: reel 6s + 11s, story 5s + 4s, split between prepare (5), place or cook (6) and the ending (7).

## Both videos

- **Cut every dead moment**: waiting, hands out of the picture, fumbling, a second take of the same action, the camera being moved, an empty machine drawer before the food goes in. Keep the single best take of each step.
- **Pick the angle for each step**: top for what happens in a bowl or on a board, side for the machine's display, the basket, the plated dish and any step where a low angle looks better (for example the spoon covering a slice). Do not switch angle more than once within one step.
- **Real speed only**: every clip plays at the speed it was filmed; a sped-up clip looks fake. To make a part shorter, cut a shorter piece: the start of the action and its result, or the best 2 to 3s of it.
- **Long waits**: skip them. Show the timer being set, cut to its last seconds and the finished timer.
- **One idea per cut**: each segment shows one action. Cuts in the ingredient and story sections are 1 to 2.5s; the rest 2 to 6s. Do not leave a segment that starts or ends in the middle of an action.
- **Check the first picture of every segment**: the clip's contact sheet can show the object a second later than expected (for example an empty basket before the bread goes in). Start the cut once the subject is there.

## Reel (up to 59s)

Follow the section lengths above: 8 + 6 + 6 + 3 + 10 + 6 + 11 + 9 is about 59, so trim the last section to stay at or under 58.5s.

## Story (up to 30s)

A separate, tighter cut with the same sections, copied from the team's story. Aim for 29.5 to 29.95s; never over 30s.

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

**Time each section to the voice-over.** The team starts a section a little before its words are spoken: preheat 0.5s before "Preheating", ingredients 1s before "Add", stir 0.5s before "Stir", spread 0.1s before "Spread", basket on "Place", set the cook and the ending on their words. Read the word times in `projects/<recipe>/videos/voiceover-<tool>.words.json`, move each section to start there, and stretch or shorten its shots to fill the gap to the next section (a display section keeps its shots and changes only the last one, so the beeps stay on the presses). Move the section's sound effects with it.

Labels (style `label`, no `prefix`) go on the ingredient shots and the bare slice, as in the reel. No step captions: the subtitles say the steps. The end card is one step caption, "For more recipes, visit:\nCOOKITREALGOOD.COM", from 0.2s after the last spoken word (or 1s into the ending) to the end.

## Reel captions

Taken from the team's finished reel. Sentence case, short, one idea per caption, each on screen 1.5 to 6s while its action happens. Temperatures in the recipe's own units, the same as the story says. Put them in `outputs.reel.captions`.

| Where | Caption (style) | Example |
| --- | --- | --- |
| Hero, first 3s | The recipe name (step) | "Air Fryer Garlic Bread" |
| Hero, rest | A one-line promise (step) | "Crispy, buttery, perfectly golden" |
| Preheat | What is set (step) | "Preheating your air fryer to 180°C" |
| Each ingredient | The ingredient (label, prefix "Add"), and for the whole ingredient section one step caption | "Softened butter", "Chopped parsley", "Black pepper", "Grated Parmesan cheese"; below: "In a mixing bowl" |
| Stir | The goal (step) | "Stir until they're well blended" |
| Prepare | The food (label, prefix "Spread"), then the action (step) | "Slices of French bread", "Garlic butter mixture"; "Covering the entire surface" |
| Place | Where and how (step) | "Place them in the basket", "Single layer" |
| Cook | Setting and result (step) | "Air fry, 180°C for 4 mins", "Until golden brown and crispy" |
| Ending | Serving line (step), about 3s | "Serve the slices warm" |
| End card, last 8 to 9s | Two captions in turn (step): about 4s of "For more recipes,\nvisit our website", then the rest "COOKITREALGOOD.COM" with `"effect": "zoom-out"` | text only (the logo already sits top right) |

Write them from the recipe, never invent amounts or temperatures: use what the editor or the recipe gives, or what the machine's display shows in the footage. Keep a line under about 35 characters (longer text wraps to two lines, never more than two). Do not put a caption on the very first or last frame only; give each at least 1.5s. A label sits near the top, so use it only where the top of the picture is free (the top camera over a bowl is; the machine's display is not: use a step caption there).

## Sound

Neither video keeps the raw clips' own sound (until the reel's default changes, set `"sound": false` on every reel segment). Sound effects from `assets/sfx/` stand in for it: put one on each action people expect to hear (butter hitting a hot pan, a knife on the board, the air fryer basket closing, the bite), starting on the frame the action happens. One effect at a time, from the README's list; leave quiet actions quiet.

Sync each effect to the real moment, not to the cut: find the second the action happens in the clip (a frame where the button is pressed, the display changes, the basket shuts, the plate touches the table; with clip sound, the click or beep itself), then place it at `segment start in the video + (moment in clip - segment start in clip)`. A press on the machine gets `appliance-beep.m4a` on each press; the finished timer gets `timer-ding.m4a` on the frame "End" shows. An effect on a cut that shows no action (a camera move, a still plate) sounds wrong: move it to the shot where the action is, or leave it out.

- **Reel**: music from `assets/music/` goes under everything (see the skill's Step 7). The team's reel has one whip-pan blur just before the plated dish: put `whoosh.m4a` on it, starting about 0.2s before the cut. A label popping in may get `pop.m4a`, sparingly.
- **Story**: the approved voice-over plays from the start, so time the cuts to the spoken steps. It speaks the recipe's own units, the same as the reel. Music only if the editor asks, quiet under the voice.

## Story subtitles

`cirg video voice` writes them from the voice tool's word times, in the team's style: white capitals with a black edge and a soft shadow, low in the picture, up to three words at a time (a new group after a sentence, a comma or a pause), and the word being spoken in yellow. Each word is one caption (`style: "subtitle"`, `highlight`: which word, from 0). Leave them as written; to change a word, change the script and make the voice-over again.

## Picture

- **Steady only the hand-held shots**: the team steadies its hand-held hero shots of the finished dish (set `"steady": true` on those segments; it zooms in 8%) and leaves every tripod shot as filmed. Never steady a tripod shot: it only adds a float and a zoom.
- **Crop like the team**: tripod shots use the default centre crop. A hero shot may be cropped off-centre or tighter to frame the best slices. The last plate shot slowly slides across the plate: give it a `crop` and a `pan` (where the crop ends), about 300px over 4s.
- **Jump cuts instead of waiting**: for a step that repeats (slices going into the basket one by one), show each result for about 0.5s, one cut per slice, with the hand already out of the picture.

`apply` does these to every clip without being asked; nothing to set in the plan:

- **Colour graded**: a little more contrast and colour, light sharpening, and a dark clip brightened towards the others. The machine stays black.
- **Logo**: Cook It Real Good in the top-right corner for the whole video, white and orange with a soft shadow, high in the corner where the team's published reels put it (231px wide, 65px from the right, 61px from the top). Keep text and labels out of that corner.
- **Full HD**: 1080x1920, 30fps. A video that comes out another size is refused.

## Framing

Footage that is not vertical is cropped to 9:16 around the centre. If the food or the hands would be cut off, set a `crop` on that segment around them. If the footage is already vertical, no crop is needed.
