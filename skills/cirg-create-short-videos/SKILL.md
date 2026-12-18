---
name: cirg-create-short-videos
description: Turn an editor's raw side and top cooking videos (usually 10 to 30 clips) and the final recipe into a reel/TikTok video (up to 100s, cut like the team's published reels, with step captions, ingredient labels and music) and/or a story video (up to 30s, with a voice-over and its word-by-word subtitles), after the editor approves a step-by-step script. Also changes a video already made. Use when an editor sends a folder of raw videos and asks for a reel, TikTok, story or short video.
---

# CIRG Create Short Videos

The user is a content editor, not a developer: plain English, no raw JSON, command output or tool names unless asked; explain any problem in one sentence with what to do. You read the recipe, write the script, watch the raw footage, choose what to keep and write the cut plan. The `cirg video` command cuts, joins and exports exactly what the plan says. You never change the original videos. Posting a finished video is the job of `cirg-schedule-posts`, which you offer in Step 10 and which sends nothing until the editor says yes. One recipe per run. For the horizontal YouTube video (the full video), use `cirg-create-full-videos` instead; it reuses this skill's plan and footage notes.

## What each video gets

| Reel (up to 100s, as long as the recipe needs) | Story (up to 30s) |
| --- | --- |
| Back sound, always: a track from `assets/music/`, or one the editor brings. No voice-over. | A voice-over read from the approved script, in the team's brand voice, always. No music. |
| Step captions (the recipe name, a one-line promise, each step, a closing line). | Subtitles of the voice-over, word by word. |
| Ingredient labels: around the bowl's rim as the bowl fills, or one at a time near the top with a verb ("Add" / "Softened butter"). | Ingredient labels. |
| The team's swipe into the first step and into the plate, and a clock over a long wait. | |
| The end card: "For more recipes, visit our website", then COOKITREALGOOD.COM (in SF Pro), which zooms out into place. | The same end card. |

**Only when the editor asks** (never offer these yourself): music on the story (its own track, which may differ from the reel's); a voice-over on the reel (script approval, voice-over and subtitles as for the story, Step 4); a story without a voice-over (its steps then go in step captions as on the reel, and it needs music); a reel without music (`"music": false`: the clips' own sound, kept low and even). Whenever a video has a voice-over, `apply` levels it and dips the music under it while it speaks, so the voice stays clear.

Both videos are Full HD (1080x1920), play every clip at its real speed, and get the same finish from `apply` without asking: each clip lightly colour graded, every shot whose camera moves found on its raw clip and steadied before the parts are joined, and the Cook It Real Good logo in the top-right corner the whole time.

Neither video keeps the raw clips' own sound unless the editor asks for it on a part of the reel. (Checked: the raw clips do carry their own sound, such as sizzle and clinks, but `apply` mutes it by default, so the video without sounds is silent unless a reel part keeps its clip sound or the reel has no music; then that clip sound stays in it.)

## The two videos of a version

Every `apply` makes two videos of each type in the same render, in the same `v-N` folder, so they always match:

| File | What it is |
| --- | --- |
| `<recipe slug>-reel.mp4`, `<recipe slug>-story.mp4` | The **complete video**: the reel with its music, the story with its voice-over. This is the one the editor reviews and posts. |
| `<recipe slug>-reel-wo-sounds.mp4`, `<recipe slug>-story-wo-sounds.mp4` | The **video without sounds**: no music, no voice-over, so the editor can add trending audio in the platform. Never waits for audio, never posted automatically; you tell the editor its path. |

The complete reel is not rendered until it has its music, and the complete story until it has its voice-over (or the editor chose to go without: `"music": false` on the reel, `"voiceover": false` and a music track on the story). Without that, `apply` makes only the video without sounds and says what it waits for (`askUser`); once the audio is ready, apply again and the same `v-N` gets its complete video. A new `v-N` is made only when the editor asks for a change after seeing the videos. A problem you find in your own check is fixed by rendering again with `--in-place`: the newest version is rewritten, so no failed or half-way version is left behind.

**Not built yet** (say so in one sentence if it comes up, and make the rest):

- **Sound effects.** The team is redoing them; leave them out of both videos.
- **Subtitles for a recorded voice-over.** Generated voice-overs get them; a recorded `voiceover.m4a` plays without subtitles.

The team's fonts (Montra for titles and verbs, SF Pro for ingredient names and the website on the end card, Google Sans Flex ExtraBold for subtitles, standing in for CapCut's ZY Resolve) live in the skill's `assets/fonts/` (or `fonts/` in the work folder, which wins); any that is missing is drawn in the bundled Khula Bold (see `references/fonts.md`).

## Files

| File | Use |
| --- | --- |
| `references/editing-rules.md` | How long a reel runs, its sections, what to keep and cut, transitions, how to word the captions and labels, and the story's cut. |
| `references/reel-examples.md` | The team's ten published reels, one per kind of recipe (air fryer, pasta, skillet, oven, salad, drink, dessert), each as a timeline with its captions. Open the one closest to the recipe before writing the script. |
| `references/story-examples.md` | The team's nine published stories, each with its script and timeline. Open the one closest to the recipe before writing the story script. |
| `references/cut-plan.md` | The `cut-plan.json` format and every field. |
| `references/fonts.md` | Which font goes on which text, and what is still open. |
| `references/*-frames.jpg` | A frame sheet of each of the team's reels and stories. Open the one closest to the recipe when a rule leaves a detail open. |
| `assets/fonts/` | The team's video fonts (Montra, SF Pro Text Medium and Google Sans Flex ExtraBold) and their README. |
| `assets/music/README.md` | The licensed back sound tracks (file names, lengths, seasonal ones). You never edit them. |

## Asking questions

Ask one question per message, then stop and wait. Always ask with your question tool (for example `AskUserQuestion`): 2 to 4 clickable options with the recommended one first, marked "(Recommended)", so the editor clicks instead of typing. Typing is only for the tool's "Other" choice. Only if you have no question tool, use numbered options and say "Reply with the number." Say in one sentence why you ask. Skip any question already answered. When you are unsure what the editor wants, ask instead of guessing.

## Step 0. Pick the mode

| Mode | When | Do |
| --- | --- | --- |
| New video | A footage folder with `side/` and `top/`, no plan yet. | Steps 1 to 10. |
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

Open the closest reel in `references/reel-examples.md` (and for a story the closest story in `references/story-examples.md`) first, then write the script from the recipe as the recipe's steps in cooking order, in the section order of `references/editing-rules.md`, in the tone of that reel's captions. Temperatures go in both units, the recipe's unit first ("180°C (360°F)"), and the story speaks the recipe's unit. Show it as one table per video:

- **Reel**: the target length (8s hero + about 3.5s per step caption + the ending, see the rules), then for each part the step captions (the recipe name, the promise, each step, the closing line), the labels on that part (with a verb where there is one, for example "Add" / "Softened butter"; where they go on the picture is decided from the footage in Step 6, so leave it out), and about how long it lasts.
- **Story**: the voice-over text per part, as it will be spoken, and about how long it lasts: the hook, one short instruction per step, a short closing line, 55 to 65 words in all (`references/editing-rules.md`, "Story", "Script"). The labels, only for ingredients the voice does not name.

Send the script as a chat message first, so the editor can read it, then ask "Happy with this script?" with the question tool, options "Yes, make the video" (Recommended) and "Change something (tell me which lines)". When you offer choices for one line (for example two hooks), make each one a "Yes, with …" option. Never put the script only inside the question, where the tool's window hides it. On a change, fix those lines and show the whole script again. Repeat until approved. Do not touch the footage before the script is approved.

## Step 4. Make the voice-over and get it approved

Do this for the story, and for the reel only when the editor asked for a voice-over on it. Skip it for a reel only, and for a story the editor wants without a voice-over. A video with a voice-over is cut to it, so it comes first.

1. If there is no plan yet, run Step 5's `plan` command first. Put the approved script, as one text, in `outputs.<story|reel>.script` of the plan, then run `npm run cirg:video -- voice <planFile>` (`--only=story` or `--only=reel` for one). It reads each script with ElevenLabs (the team's choice; `--tool=fish` for Fish Audio), saves `voiceover-<tool>.mp3` (story) or `voiceover-reel-<tool>.mp3` (reel) in the footage folder, sets that output's `voiceover` to it, and writes the word-by-word subtitles into its captions. On a reel with a voice-over the subtitles say the steps, so keep only the recipe name, labels, clock and end card as step captions, as in the story. Write numbers the way they should show in the subtitles ("360", "4 minutes"); the tool says them aloud. Play the file to the editor.
2. Ask "Happy with the voice-over?" with options "Yes" (Recommended), "Make it again" and "Change the script" (back to Step 3 for the lines to change).
3. If the voice runs past about 27s, shorten the script: show only the changed lines, get them approved, and make the voice-over again. Speed it up by at most 10% to close a small gap; never more.
4. If making it fails (no key, no credit, the service is down), tell the editor why in one sentence (the keys go in `.env`, see `.env.example`), make the reel anyway, and offer to make the story from a recorded voice-over file instead.

## Step 5. Plan and watch the footage

Run `npm run cirg:video -- plan <folder>` (the `--` is needed so npm passes flags on to cirg). It lists every clip with its length and size, finds a voice-over, and writes `projects/<recipe>/videos/cut-plan.json`. Read `notes` and `needsInput`. If the order note says filename order and recording time differ, ask which order is the cooking order. Landscape clips are cropped to vertical without a question. If the command says a plan already exists, ask whether to change it (Edit mode) or start over (`--force`).

Run `npm run cirg:video -- frames <planFile>`. For each clip it writes a contact sheet (a small picture every few seconds, 6 per row) and lists `sceneChangesAt`. Open every sheet. The tile at row `r`, column `c` (both from 0) is at second `(r * 6 + c) * secondsPerTile`. Note for each clip which script part it shows, when, which camera it is (top or side), where the footage is dead (waiting, no hands, repeated takes), and the moments the rules ask for: the timer's last seconds and "End", the empty burner or board after the cooking, the bowl's position and size in the picture, to choose its label kind (`references/editing-rules.md`, "Ingredient labels"). Keep a list of the clips you will not use and why (a second take, blurry, the camera moving, a step the script leaves out); you report it in Step 8.

## Step 6. Choose the cuts

Follow `references/editing-rules.md`. Fill `outputs.reel.segments` and `outputs.story.segments` in `cut-plan.json` (format in `references/cut-plan.md`) so each part of the approved script gets its footage. For each segment, name its `subject` first (what the voice or step is about there: the dish, the ingredient going in, the dial being set), then pick the moment and `crop` that show it clearly, by the six points under "Show the subject clearly" in the editing rules. Leave out empty shots (an empty oven, pan or board), and start a hand-held shot after the camera settles; `apply` steadies shaky shots by itself. Put the swipes on the first step and on the plate. The story is a separate, tighter cut timed to the approved voice-over, not the reel shortened, ending on the hero's bite shot when there is one. Keep each total under its limit: reel 100s, story 30s. A plan made before 2026-12-15 may still say `"maxSeconds": 59` for the reel; the 100s limit wins. A plan made before the `subject` field has none on its segments, and `apply` refuses it: add a `subject` to each segment first (the shot's content, or `"empty beat"`). Write `outputs.reel.captions` from the approved script, timed to the finished reel, with the clock over a long wait. Then go straight to Step 7: the script approval covers the cuts.

## Step 7. Render and check

1. **Ask for the music before the first render.** For the reel, and for a story the editor wants music on or without a voice-over: ask which back sound that video should have: three tracks from `assets/music/README.md` that fit the recipe (skip the Christmas and winter ones outside the season), with no "No music" option unless the editor asked for none; the editor may also give their own file (copy it into `assets/music/` first). Ask about each video on its own, since the reel and story may use different tracks. Set `outputs.<name>.music`. A story with a voice-over (Step 4) gets music only if the editor asked. Do not render the complete video first and add the music after.
2. Run `npm run cirg:video -- apply <planFile>` (add `--only=reel` or `--only=story` for one). Each render writes both videos of each type into one version, `output/<recipe>/videos/<reel|story>/v-N/` (H.264, 1080x1920, 30fps): the complete video `<recipe>-<reel|story>.mp4` and the video without sounds `<recipe>-<reel|story>-wo-sounds.mp4`, with what made them in `v-N/assets/`. If it lists `askUser` (`waiting`), the complete video was not made: do what it says (music, voice-over) and apply again; the same version is completed. If it lists `problems`, fix the plan and run again; `failed` says why an output failed. `steadied` lists the shots it steadied, with their shake before and after (20 or less is steady) and `movedTo` when it moved a shot to a steadier stretch of the clip. If it lists `checkSteadied`, look at those parts on the parts sheet in step 3: a moved shot must still show its subject, and rim labels on a steadied shot must still sit on the bowl (move the circle if not). If it lists `fixShake`, fix each sentence in that video's `shake` (another part of the clip, or one shot instead of two) and render again **with `--in-place`**, so the fix does not become another version. If it lists `fontsMissing`, tell the editor in one sentence which font was replaced and that the file goes in `assets/fonts/`.
3. Run `npm run cirg:video -- frames <planFile> --rendered` (it checks the complete videos) and open the sheets. The parts sheet (`partsSheet`) has one picture from the middle of every segment, in the order of `parts`, which names each one's subject: check that every part shows its `subject` clearly (big enough, sharp, not blocked, whole, clear of the text, long enough), with no empty oven, pan or board outside the empty beat; the first and last pictures are the finished dish, no cut starts or ends mid-action, nothing important is cut off, the captions match the script, rim labels sit on the bowl's rim. Put the sheet beside the closest reel's frame sheet in `references/`: the rhythm, caption places and ending should look alike. Fix the plan and render again with `--in-place` if not (your own check never makes a new version).

## Step 8. Summary

Tell the editor:

1. **Clips used**, in the order they play: file name, view (side or top), order.
2. **Clips not used**: file name and why, one short reason each.
3. **Description**: one or two sentences on what each video shows and its length.
4. **The videos**: show each complete video in the chat session so the editor can watch it before being asked anything: embed or attach it when your agent can show video there, otherwise give a clickable link to the saved file (`output/<recipe>/videos/<reel|story>/v-N/<recipe>-<reel|story>.mp4`). Also name the path of each video without sounds (no music, no voice-over) in the same version, and say it is for adding trending audio in the platform and is not posted.

The captions for posting are written by `cirg-schedule-posts` (brand voice, one per network, approved in chat), and a post's cover is a frame it picks from the hero shot: leave both out of this summary.

## Step 9. Get the videos approved

Only after the editor has seen each complete video (Step 8), ask "Happy with the videos?" with options "Yes" (Recommended) and "I want to change something". On the second, go to "Editing an existing video" (a revision the editor asks for is a new `v-N` holding both videos again). Repeat until the editor says yes.

When the editor says yes, log it, once per video made: `npm run cirg:log -- add videos --title="<recipe name>" --type=<reel|story> --status=done --path=<the complete video file> --notes="<anything the editor should know, or leave out>"`. Use `--status="partly done"` if the editor stopped before approving, or `--status=failed` if it could not be made, with the reason in `--notes`. After "Editing an existing video", log again only for a video whose result changed. Never show the editor the command or its output; at most say "I added this to your log".

## Step 10. Offer posting

Right after the log lines of Step 9, offer to post what was just approved, once per run ("Editing an existing video" and its new approval do not ask again), following `references/handover.md` in `cirg-schedule-posts` for the readiness check, the question and the hand-over. Name the videos approved in this run: "the reel and the story", "the reel" or "the story" (leave out a video that is partly done or failed). Posting uses the complete video, never the video without sounds. Hand over the recipe and the `v-N` of each complete video `apply` made, for example "garlic-bread: the reel, version 2, and the story, version 1".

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
| add or remove a swipe | `transition` of the segment after the cut | `apply <plan> --only=<output>` |
| a label sits off the bowl | its `rim` (`x`, `y`, `radius`) | `apply <plan> --only=<output>` |
| keep the real sound on a part | `"sound": true` on that reel segment | `apply <plan> --only=reel` |
| add music to the story | the story's `music` (ask which track, as in Step 7, item 1) | `apply <plan> --only=story` |
| no music on the reel | the reel's `"music": false` (the clips' own sound plays instead; this is the editor choosing to go without, so the complete reel is made) | `apply <plan> --only=reel` |
| a voice-over on the reel | the reel's script (approved), then Step 4 with `--only=reel`, then the reel's cuts and captions to match | `apply <plan> --only=reel` |
| a story without a voice-over | the story's `voiceover` to `false`, step captions for the steps, and a track (ask, as in Step 7, item 1) | `apply <plan> --only=story` |
| a shot is steadied but should move as filmed | `"steady": false` on that segment | `apply <plan> --only=<output>` |
| change what the voice-over says | the approved lines, then a new voice-over (Step 4), then the story's cuts to match | `apply <plan> --only=story` |
| a new voice-over recording | put the file in the footage folder and set the story's `voiceover` to its name | `apply <plan> --only=story` |

If the request is vague ("make it better"), ask what is wrong: 1. Too long or too slow 2. A step is missing or in the wrong place 3. The picture is cut off 4. The text or the voice is wrong. After rendering, check the result and tell the editor which video got a new version (the old one is kept): each new version holds the complete video and the video without sounds again. Show the new complete video as in Step 8 before asking for approval again.
