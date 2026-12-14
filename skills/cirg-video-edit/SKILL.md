---
name: cirg-video-edit
description: UNFINISHED, still being built: do not offer it to editors yet. Turn an editor's raw side and top cooking videos into one reel/TikTok video (up to 59s, with step captions, the footage's own sound and music) and one story video (up to 30s), cutting out the parts that are not needed, for one recipe or a whole folder of recipes, or changing a video already made. Use when an editor sends a folder of raw videos and asks for the reel, TikTok or story.
---

# CIRG Video Edit

> **Unfinished skill.** The video skill is still being built and finished in a later PR. If an editor asks for a reel or story, tell them in one sentence that video editing is not ready yet and that the team is finishing it, and do not run `cirg video`. Only continue if the person asks you to test or work on this skill itself.

The user is a content editor, not a developer: plain English, no raw JSON, command output or tool names unless asked; explain any problem in one sentence with what to do. You watch the raw footage, choose what to keep and write the cut plan. The `cirg video` command cuts, joins and exports exactly what the plan says. You never change the original videos and never upload anything.

The reel gets step captions, ingredient labels, an end card ("For more recipes, visit our website", then COOKITREALGOOD.COM: text only, no logo), the raw clips' own sound and one music track. The story is cuts plus the team's recorded voice-over (from the footage folder) and an optional music track; its word-by-word subtitles are not built yet. Say so if the editor asks for them, and offer the story without them. Either video can carry sound effects from `assets/sfx/` (a whoosh on a fast cut, a pop on a label).

## Files

| File | Use |
| --- | --- |
| `references/cut-plan.md` | The `cut-plan.json` format and every field. |
| `references/editing-rules.md` | What to keep, cut and speed up, for the reel and for the story, and how to write the captions. |
| `references/examples/` | The team's finished reel and story (the target look) with a frame sheet of each. Open the frame sheets when a rule leaves a detail open. |
| `assets/sfx/README.md` | The sound effects (whoosh, pop) and when to use them. |
| `assets/music/README.md` | The licensed music tracks (file names, lengths, seasonal ones). The command reads them; you never edit them. |

## Asking questions

Ask one question per message, then stop and wait. Always ask with your question tool (for example `AskUserQuestion`): 2 to 4 clickable options with the recommended one first, marked "(Recommended)", so the editor clicks instead of typing. Typing is only for the tool's "Other" choice. Only if you have no question tool, use numbered options and say "Reply with the number." Say in one sentence why you ask. Skip any question already answered. When you are unsure what the editor wants, do not guess: ask. Ask when any of these is true:

- No footage folder was given, or no clips were found in it.
- The plan result lists something in `needsInput` (ask about exactly those items, one at a time).
- A cut plan for this recipe already exists and the editor has not said whether to change it or start over.
- The clip order looks wrong (see `notes` in the plan result).

## Step 0. Pick the mode

| Mode | When | Do |
| --- | --- | --- |
| New run | A footage folder with `side/` and `top/`, no plan yet. | Steps 1 to 5. |
| Bulk run | A folder with one subfolder per recipe. | Steps 1 to 5 for every recipe, one summary table and one question set. |
| Edit | `projects/<recipe>/videos/cut-plan.json` exists and the editor wants a change. | Go to "Editing an existing run". Never run `plan` again. |

If it is unclear, ask "What would you like to do?" with clickable options: "Make the reel and the story" (Recommended), "Make only the reel", "Make only the story", "Change a video I already made".

## Step 1. Plan

If the editor has not named a footage folder and `footage/` has no clips, ask for it as the only question (offer folders that contain `side/` or `top/` as options, never `guides`, `output`, `projects`, `node_modules` or hidden folders). The usual place is `footage/<recipe>/`, named after the focus keyword, with `side/`, `top/` and the voice-over (`voiceover.m4a`); `plan` reads `footage/` when no folder is given.

Run `npm run cirg:video -- plan <folder>` (the `--` is needed so npm passes flags on to cirg). It lists every clip with its length and size, finds the voice-over, and writes `projects/<recipe>/videos/cut-plan.json`. Read `notes` and `needsInput` in the result. If the order note says filename order and recording time differ, ask which order is the cooking order, then reorder by writing the segments in that order. If it says a clip is landscape or has sound, no question is needed: landscape is cropped to vertical, the reel keeps the clips' sound and the story drops it. If it says there is no voice-over file, tell the editor in one sentence that the story is made without one until they add it to the footage folder.

If the command says a plan already exists, that recipe was done before: ask whether to change it (Edit mode) or start over (`--force`).

## Step 2. Watch the footage

Run `npm run cirg:video -- frames <planFile>`. For each clip it writes a contact sheet image (a small picture every few seconds, 6 per row, left to right and top to bottom) and lists `sceneChangesAt`. Open every sheet and look. The tile at row `r`, column `c` (both counted from 0) is at second `(r * 6 + c) * secondsPerTile`. Write down for each clip which steps happen, when, and where the footage is dead (waiting, no hands in the picture, repeated takes). If a time is uncertain, cut a short test and look at it rather than guess.

## Step 3. Choose the cuts

Follow `references/editing-rules.md`. Fill `outputs.reel.segments` and `outputs.story.segments` in `cut-plan.json` (format in `references/cut-plan.md`). The story is a separate, tighter cut of the same footage, not the reel shortened at the end. Keep each total under its `maxSeconds`.

Also write `outputs.reel.captions` (format in `references/cut-plan.md`, wording rules in `references/editing-rules.md`): the title, the step captions, the ingredient labels and the end card, timed to the finished reel. Take the wording from the recipe if the editor gave one (a recipe draft or text); otherwise from what the footage shows. Show the editor one table per recipe: output, order, angle and clip, start to end, speed, and the total length, then the caption list with its times. Ask "Happy with these cuts and captions?" with clickable options ("Yes, make the videos" (Recommended) and "I want to change something"). On the second, ask what to change and edit the plan.

## Step 4. Render

Run `npm run cirg:video -- apply <planFile or projects>` (add `--only=reel` or `--only=story` for one). Each render is a new **version**: `output/<recipe>/videos/reel/v-N/reel.mp4` and `.../story/v-N/story.mp4` (H.264, 1080x1920, 30fps), with what made it (clip parts, music, sound effects, voice-over, captions, the cut plan) in `v-N/assets/`. Earlier versions stay; the highest number is the newest. If it lists `problems`, fix the plan and run again. If an output fails, the result says why in `failed`.

## Step 5. Check and report

Run `npm run cirg:video -- frames <planFile> --rendered`: it makes a contact sheet of each finished video (and nothing for the raw clips, which are quick to skip). Open them and check that the first and last pictures are the finished dish, that no cut starts or ends in the middle of an action, and that nothing important is cut off at the edges. Fix what is wrong in the plan and render that video again. Confirm the lengths in the result are under the limits. Tell the editor where the files are, the length of each, and anything you could not do. In a bulk run, a short list per recipe.

## Step 6. Music

The videos are made without music first. When `apply` returns `askUser`, ask the editor which music each video should have: reel and story can have different tracks. Ask one question per video (reel first), with clickable options: three tracks from `assets/music/README.md` that fit the recipe (skip the Christmas and winter ones outside the season), the recommended one first, plus "No music". Set `outputs.<name>.music` in the plan to the file name and run `apply <plan> --only=<name>` again. The music is trimmed to the video, faded in and out, and kept under the footage's sound. If the editor says it is too loud or too quiet, change `musicLoudness` (default -30, higher is louder) and render that video again. Rendering the reel again takes about two minutes.

## Editing an existing run

The plan file holds every choice, so change only what was asked, then render only what changed.

| The editor says | Change in `cut-plan.json` | Then run |
| --- | --- | --- |
| make the reel shorter or longer | remove, trim or add reel segments | `apply <plan> --only=reel` |
| make the story shorter or longer | the same for story segments | `apply <plan> --only=story` |
| use the other camera for a step | that segment's `angle` and `file` (and start and end) | `apply <plan> --only=<output>` |
| drop or add a step | remove or add its segments | `apply <plan> --only=<output>` |
| speed up a slow part | that segment's `speed` | `apply <plan> --only=<output>` |
| the crop cuts something off | that segment's `crop` | `apply <plan> --only=<output>` |
| change a caption's wording or timing | `captions` of that output | `apply <plan> --only=<output>` |
| change the music, or make it louder or quieter | `music`, `musicLoudness` of that output | `apply <plan> --only=<output>` |
| add, move or remove a sound effect | `sfx` of that output | `apply <plan> --only=<output>` |
| a new voice-over recording | put the file in the footage folder and set the story's `voiceover` to its name | `apply <plan> --only=story` |

Ask for the missing detail with one question. If the request is vague ("make it better"), ask what is wrong: 1. Too long or too slow 2. A step is missing or in the wrong place 3. The picture is cut off. After rendering, check the result and tell the editor which video got a new version (the `version` and `file` in the output; the old version is kept).
