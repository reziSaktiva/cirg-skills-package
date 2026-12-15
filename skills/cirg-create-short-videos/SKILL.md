---
name: cirg-create-short-videos
description: UNFINISHED, still being built: do not offer it to editors yet. Turn an editor's raw side and top cooking videos (usually 10 to 30 clips) and the final recipe into a reel/TikTok video (up to 59s, with part titles, ingredient labels, music and sound effects) and/or a story video (up to 30s, with a voice-over, its word-by-word subtitles and sound effects), after the editor approves a step-by-step script. Also changes a video already made. Use when an editor sends a folder of raw videos and asks for a reel, TikTok, story or short video.
---

# CIRG Create Short Videos

> **Unfinished skill.** This skill is still being built and finished in a later PR. If an editor asks for a reel or story, tell them in one sentence that short videos are not ready yet and that the team is finishing it, and do not run `cirg video`. Only continue if the person asks you to test or work on this skill itself.

The user is a content editor, not a developer: plain English, no raw JSON, command output or tool names unless asked; explain any problem in one sentence with what to do. You read the recipe, write the script, watch the raw footage, choose what to keep and write the cut plan. The `cirg video` command cuts, joins and exports exactly what the plan says. You never change the original videos and never upload anything. One recipe per run.

## What each video gets

| Reel (up to 59s) | Story (up to 30s) |
| --- | --- |
| Back sound: a track from `assets/music/`, or one the editor brings. | A voice-over read from the approved script, in the team's brand voice. |
| Sound effects from `assets/sfx/` on the actions they match. | The same sound effects. |
| A title per part of the recipe (from the script). | Subtitles of the voice-over, word by word. |
| Verb + ingredient labels ("Add" / "Softened butter") on the ingredient shots. | Music only if the editor asks. |
| The end card: "For more recipes, visit our website", then COOKITREALGOOD.COM, which zooms out into place. | The same end card. |

Both videos are Full HD (1080x1920), play every clip at its real speed, and get the same finish from `apply` without asking: each clip lightly colour graded (hand-held shots also steadied), and the Cook It Real Good logo in the top-right corner the whole time.

Neither video keeps the raw clips' own sound: the sound effects stand in for it.

**Not built yet** (say so in one sentence if it comes up, and make the rest):

- **Subtitles for a recorded voice-over.** Generated voice-overs get them; a recorded `voiceover.m4a` plays without subtitles.
- **Reel without clip sound by default.** Until then, set `"sound": false` on every reel segment.
The team's fonts (Montra for titles and verbs, SF Pro for ingredient names, Google Sans Flex ExtraBold for subtitles, standing in for CapCut's ZY Resolve) live in the skill's `assets/fonts/` (or `fonts/` in the work folder, which wins); any that is missing is drawn in the bundled Khula Bold (see `references/fonts.md`).

## Files

| File | Use |
| --- | --- |
| `references/editing-rules.md` | What to keep and cut, for the reel and for the story, how to word the titles and labels, and where sound effects go. |
| `references/cut-plan.md` | The `cut-plan.json` format and every field. |
| `references/fonts.md` | Which font goes on which text, and what is still open. |
| `references/examples/` | The team's finished reel and story (the target look) with a frame sheet of each. Open the frame sheets when a rule leaves a detail open. |
| `assets/fonts/` | The team's video fonts (Montra, SF Pro Text Medium and Google Sans Flex ExtraBold) and their README. |
| `assets/sfx/README.md` | The sound effects and when to use them. |
| `assets/music/README.md` | The licensed back sound tracks (file names, lengths, seasonal ones). You never edit them. |

## Asking questions

Ask one question per message, then stop and wait. Always ask with your question tool (for example `AskUserQuestion`): 2 to 4 clickable options with the recommended one first, marked "(Recommended)", so the editor clicks instead of typing. Typing is only for the tool's "Other" choice. Only if you have no question tool, use numbered options and say "Reply with the number." Say in one sentence why you ask. Skip any question already answered. When you are unsure what the editor wants, ask instead of guessing.

## Step 0. Pick the mode

| Mode | When | Do |
| --- | --- | --- |
| New video | A footage folder with `side/` and `top/`, no plan yet. | Steps 1 to 9. |
| Edit | `projects/<recipe>/videos/cut-plan.json` exists and the editor wants a change. | Go to "Editing an existing video". Never run `plan` again. |

If the editor gives a folder holding several recipes, ask which one to make first; the others wait for their own run.

## Step 1. Get the three required items

You need all three before anything else. Ask only for what is missing, one at a time:

1. **The raw footage folder**, inside or outside the project, with the clips sorted by camera into `side/` and `top/` subfolders, usually 10 to 30 clips. The usual place is `footage/<recipe>/`. Offer folders that contain `side/` or `top/` as options, never `guides`, `output`, `projects`, `node_modules` or hidden folders. If the clips are not sorted, look at a frame of each clip, propose which are side and which are top as one list, and ask "Is this sort right?". On yes, copy them into a new folder `footage/<recipe>/` with `side/` and `top/`; the original files stay where they are.
2. **The title**: the recipe name, the same as the folder name unless the editor says otherwise. Offer the folder name, written as a title ("Air Fryer Garlic Bread"), as the recommended option.
3. **The final recipe**: ingredients with amounts, temperatures, times and steps. Look first in the footage folder (a text, Markdown or PDF file), then in `output/<recipe>/article-draft.md` and `projects/<recipe>/draft/`. If you find none, ask: "Where is the final recipe?" with options "It's in a file or folder (I'll give the path)" and "I'll paste it here". Never write a script without the recipe: amounts, temperatures and times come only from it or from the machine's display in the footage.

## Step 2. Pick the video type

Ask "Which video do you want?" with options "Both reel and story" (Recommended), "Reel only", "Story only". An output whose `segments` stay empty in the plan is not made.

## Step 3. Write the script and get it approved

Write the script from the recipe as the recipe's steps in cooking order, in the section order of `references/editing-rules.md`. Use the recipe's own units everywhere, so the reel and the story say the same temperature. Show it as one table per video:

- **Reel**: for each part, the part title (the step caption, for example "Preheating your air fryer to 180°C"), the labels on that part (verb + ingredient, for example "Add" / "Softened butter"), and about how long it lasts.
- **Story**: the voice-over text per part, as it will be spoken, and about how long it lasts. About 2.5 spoken words per second, so 30s is about 70 words. Open with a hook ("Don't miss this garlic bread"), end on a short line ("All set!") before the end card.

Ask "Happy with this script?" with options "Yes, make the video" (Recommended) and "I want to change something". On the second, ask what to change, fix the script and show it again. Repeat until approved. Do not touch the footage before the script is approved.

## Step 4. Make the voice-over and get it approved (story only)

Skip this step for a reel only. The story is cut to the voice-over, so it comes first.

1. If there is no plan yet, run Step 5's `plan` command first. Put the approved story script, as one text, in `outputs.story.script` of the plan, then run `npm run cirg:video -- voice <planFile>`. It reads the script with ElevenLabs (the team's choice; `--tool=fish` for Fish Audio), saves `voiceover-<tool>.mp3` in the footage folder, sets the story's `voiceover` to it, and writes the word-by-word subtitles into the story's captions. Write numbers the way they should show in the subtitles ("360", "4 minutes"); the tool says them aloud. Play the file to the editor.
2. Ask "Happy with the voice-over?" with options "Yes" (Recommended), "Make it again" and "Change the script" (back to Step 3 for the lines to change).
3. If it runs past 29.5s, shorten the script: show only the changed lines, get them approved, and make the voice-over again. Speed it up by at most 10% to close a small gap; never more.
4. If making it fails (no key, no credit, the service is down), tell the editor why in one sentence (the keys go in `.env`, see `.env.example`), make the reel anyway, and offer to make the story from a recorded voice-over file instead.

## Step 5. Plan and watch the footage

Run `npm run cirg:video -- plan <folder>` (the `--` is needed so npm passes flags on to cirg). It lists every clip with its length and size, finds a voice-over, and writes `projects/<recipe>/videos/cut-plan.json`. Read `notes` and `needsInput`. If the order note says filename order and recording time differ, ask which order is the cooking order. Landscape clips are cropped to vertical without a question. If the command says a plan already exists, ask whether to change it (Edit mode) or start over (`--force`).

Run `npm run cirg:video -- frames <planFile>`. For each clip it writes a contact sheet (a small picture every few seconds, 6 per row) and lists `sceneChangesAt`. Open every sheet. The tile at row `r`, column `c` (both from 0) is at second `(r * 6 + c) * secondsPerTile`. Note for each clip which script part it shows, when, where the footage is dead (waiting, no hands, repeated takes), and the actions a sound effect matches (butter hitting the pan, a knife on the board, the basket closing), each with the second it happens in the clip. Keep a list of the clips you will not use and why (a second take, blurry, the camera moving, a step the script leaves out); you report it in Step 8.

## Step 6. Choose the cuts and the sound effects

Follow `references/editing-rules.md`. Fill `outputs.reel.segments` and `outputs.story.segments` in `cut-plan.json` (format in `references/cut-plan.md`) so each part of the approved script gets its footage. The story is a separate, tighter cut timed to the approved voice-over, not the reel shortened. Keep each total under its `maxSeconds`. Write `outputs.reel.captions` from the approved script, timed to the finished reel. Place `sfx` in both outputs on the actions you noted, from `assets/sfx/README.md`. Then go straight to rendering: the script approval covers the cuts and the sound effects.

## Step 7. Render and check

1. Run `npm run cirg:video -- apply <planFile>` (add `--only=reel` or `--only=story` for one). Each render is a new version, `output/<recipe>/videos/<reel|story>/v-N/<reel|story>.mp4` (H.264, 1080x1920, 30fps), with what made it in `v-N/assets/`. If it lists `problems`, fix the plan and run again; `failed` says why an output failed. If it lists `fontsMissing`, tell the editor in one sentence which font was replaced and that the file goes in `assets/fonts/`.
2. When `apply` returns `askUser` for music, ask which back sound the reel should have: three tracks from `assets/music/README.md` that fit the recipe (skip the Christmas and winter ones outside the season), plus "No music"; the editor may also give their own file (copy it into `assets/music/` first). The story gets music only if the editor asks. Set `outputs.<name>.music` and render that video again.
3. Run `npm run cirg:video -- frames <planFile> --rendered` and open the sheets: the first and last pictures are the finished dish, no cut starts or ends mid-action, nothing important is cut off, the titles match the script. Fix the plan and render again if not.

## Step 8. Summary

Tell the editor:

1. **Clips used**, in the order they play: file name, view (side or top), order.
2. **Clips not used**: file name and why, one short reason each.
3. **Description**: one or two sentences on what each video shows and its length.
4. **The videos**: where each file is (and its version).
5. **Sound effects**: which ones play and on which action.
6. **Caption for posting** (only when a reel was made): a recommended post caption: one hook line, the key ingredients or time, a call to action pointing to the website, and 3 to 5 hashtags.
7. **Cover**: if `output/<recipe>/images/` holds the TikTok cover from the image skill, ask "Use the TikTok cover as the video's cover?"; on yes, give its path to upload as the cover (it never goes inside the video). Otherwise suggest the best moment for a cover as a time in the reel.

## Step 9. Get the videos approved

Ask "Happy with the videos?" with options "Yes" (Recommended) and "I want to change something". On the second, go to "Editing an existing video". Repeat until the editor says yes.

## Editing an existing video

The plan file holds every choice, so change only what was asked, then render only what changed. If the change touches the script (a title, a label, the voice-over text), show the changed lines and get them approved first.

| The editor says | Change in `cut-plan.json` | Then run |
| --- | --- | --- |
| make the reel or story shorter or longer | remove, trim or add that output's segments | `apply <plan> --only=<output>` |
| use the other camera for a step | that segment's `angle` and `file` (and start and end) | `apply <plan> --only=<output>` |
| drop or add a step | remove or add its segments (and its title) | `apply <plan> --only=<output>` |
| a part is too slow | cut a shorter or livelier piece of that segment (`start`, `end`), never a faster speed | `apply <plan> --only=<output>` |
| the crop cuts something off | that segment's `crop` | `apply <plan> --only=<output>` |
| change a title or label, or its timing | `captions` of that output | `apply <plan> --only=<output>` |
| change the back sound, or make it louder or quieter | `music`, `musicLoudness` of that output | `apply <plan> --only=<output>` |
| add, move or remove a sound effect | `sfx` of that output | `apply <plan> --only=<output>` |
| change what the voice-over says | the approved lines, then a new voice-over (Step 4), then the story's cuts to match | `apply <plan> --only=story` |
| a new voice-over recording | put the file in the footage folder and set the story's `voiceover` to its name | `apply <plan> --only=story` |

If the request is vague ("make it better"), ask what is wrong: 1. Too long or too slow 2. A step is missing or in the wrong place 3. The picture is cut off 4. The text or the voice is wrong. After rendering, check the result and tell the editor which video got a new version (the old one is kept).
