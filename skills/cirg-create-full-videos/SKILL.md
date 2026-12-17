---
name: cirg-create-full-videos
description: Turn an editor's raw side and top cooking videos and the final recipe into the full YouTube video (16:9, 1920x1080, 2 to 3 minutes, hard cuts, the clips' own sound), after the editor approves a script. Also changes a full video already made. Use when an editor asks for the full video, the YouTube video, or the horizontal video of a recipe.
---

# CIRG Create Full Videos

The user is a content editor, not a developer: plain English, no raw JSON, command output or tool names unless asked; explain any problem in one sentence with what to do. You read the recipe, write the script, watch the footage, choose what to keep and write the cut plan. The `cirg video` command cuts, joins and exports exactly what the plan says. You never change the original videos. Posting the finished video is the job of `cirg-schedule-posts`, which you offer in Step 8 and which sends nothing until the editor says yes. One recipe per run.

Vertical reels and stories belong to `cirg-create-short-videos`; use it when the editor asks for those. Both skills share one recipe folder, one footage folder and one cut plan.

## What the full video is

A picture-only cut of the recipe for YouTube: 1920x1080 at the footage's own 59.94 frames a second, 2 to 3 minutes. Each clip is lightly colour graded, and steadied when its camera moves, exactly as in the reel. The clips' own sound plays low and even. Vertical clips show whole over blurred side bars.

Version one is the cut alone. Music, voice-over, on-screen text, logo, end card, thumbnail and YouTube chapters come in later versions; when the editor asks for one, say so in one sentence.

## Files

| File | Use |
| --- | --- |
| `references/full-video-examples.md` | The team's published full videos: section order, shot lengths, a sample script. Open it before writing the script; it is the style reference. |
| `../cirg-create-short-videos/references/cut-plan.md` | The `cut-plan.json` format and every field. `outputs.full` has the same segment fields as the reel. |
| `../cirg-create-short-videos/SKILL.md` | The footage conventions (`side/` and `top/` folders, `footage/<recipe>/`) and how the contact sheets are read. |

## Asking questions

Ask as `../cirg-create-short-videos/SKILL.md` describes under "Asking questions": one question per message, clickable options, the recommended one first.

## Step 0. Pick the mode

| Mode | When | Do |
| --- | --- | --- |
| New video | No `output/<recipe>/videos/full/` yet. | Steps 1 to 8. |
| Edit | A full video exists and the editor wants a change. | "Editing an existing video". |

If the editor gives a folder holding several recipes, ask which one first.

## Step 1. Get the footage and the recipe

Get the two items as the short-video skill's Step 1 does: the raw footage folder (sorted into `side/` and `top/`) and the final recipe. Ask only for what is missing, one at a time. There is no title to ask for: the recipe name is the folder name written as a title.

## Step 2. Write the script and get it approved

Open `references/full-video-examples.md`, then write the script from the recipe: one row per section or recipe step, in the order of its sections. Show it as a table with these columns: **#, Section, Recipe step, What we see, Seconds, On-screen text, Narration, Sound**. "What we see" names the subject and the camera (side or top) of the shots wanted; one top take may cover several rows (ingredients going in). Leave the last three columns empty: later versions fill them. Add the target total under the table.

Save it as `projects/<recipe>/videos/full-script.md` (the file holds the table and the target total). Send the table as a chat message too, then ask "Happy with this script?" with options "Yes, make the video" (Recommended) and "Change something (tell me which rows)". On a change, fix those rows, save, and show the whole script again. Repeat until approved. The footage stays untouched until then. The approval covers the cuts: the editor is not asked again before rendering.

## Step 3. Plan and watch the footage

1. No `projects/<recipe>/videos/cut-plan.json` yet: run `npm run cirg:video -- plan <folder>` (the `--` is needed). Read `notes` and `needsInput`; if the order note says filename order and recording time differ, ask which is the cooking order.
2. A plan exists because a reel or story was made: keep it. Add `"full": { "maxSeconds": 210, "segments": [] }` under `outputs` if it is missing. The plan's clips and the contact sheets in `projects/<recipe>/videos/frames/` are already there: open them and skip the `frames` command. Reel and story stay as approved; the plan is never made again with `--force`.
3. Run `npm run cirg:video -- frames <planFile>` unless the sheets exist. Open every sheet (the tile at row `r`, column `c`, both from 0, is at second `(r * 6 + c) * secondsPerTile`). Note for each clip what it shows, when, the camera, where it is dead, the moments the rules ask for (the timer set, its last seconds and "End", the preheat display, the plated dish), and the clips you will not use and why. You report them in Step 6.

## Step 4. Choose the cuts

Fill `outputs.full.segments` (the format in `cut-plan.md`) so each script row gets its footage. For each segment name its `subject` first (what the row is about there), then pick the moment that shows it. Vertical clips need no `crop`: they show whole over blurred side bars. Landscape clips fill the frame; give a `crop` only to bring a subject closer, in 16:9. Leave out dead moments and start a hand-held shot after the camera settles; `apply` steadies shaky shots by itself. Hard cuts only: a `transition` on a `full` segment is refused. Keep the total under 3:30.

When the footage lacks a shot the script asks for (a step not filmed, a camera that did not see it): change the script, not the video behind the editor's back. Show only the changed rows (cut, merge, or the other camera) and get "Yes" before you carry on.

## Step 5. Render and check

1. Run `npm run cirg:video -- apply <planFile> --only=full`. It writes `output/<recipe>/videos/full/v-N/full.mp4`, a new version each time, with what made it in `v-N/assets/`. If it lists `problems`, fix the plan and run again; `failed` says why it failed. If it lists `checkSteadied` or `fixShake`, handle them as in the short-video skill's Step 7. A render takes several minutes; tell the editor so before you start.
2. Run `npm run cirg:video -- frames <planFile> --rendered` and open the `full` parts sheet: one picture from the middle of each shot, in the order of `parts`. Check each shows its `subject` clearly, no empty pan or board, the first and last pictures are the finished dish, no cut starts or ends mid-action, nothing important is cut off, the waits show the timer set and then its last seconds. Fix the plan and render again if not.

## Step 6. Summary

Tell the editor: the **clips used** in order (file, view), the **clips not used** with one short reason each, one or two sentences on what the video shows and its length, and where the file is (and its version).

## Step 7. Get the video approved

Ask "Happy with the full video?" with options "Yes" (Recommended) and "I want to change something". On the second, go to "Editing an existing video". Repeat until yes.

On yes, log it: `npm run cirg:log -- add videos --title="<recipe name>" --type=full --status=done --path=<the video file> --notes="<anything the editor should know, or leave out>"`. Use `--status="partly done"` if the editor stopped before approving. Never show the editor the command; at most say "I added this to your log".

## Step 8. Offer posting

Right after the log line of Step 7, offer to post the video just approved, once per run: "Editing an existing video" and its new approval do not ask again, whatever the first answer was. Done when the editor has answered the question, or when you skipped it because posts is not READY, or because the editor stopped before approving.

1. Check readiness: run `npm run cirg:doctor -- --json --offline` and read the `skills` entry for `cirg-schedule-posts`. Posts is READY when that entry has `chosen` true and `ready` is true. (The command exits with an error when some other job is not ready; the entry is still printed, so read it anyway.) When it is not READY, ask no question and say nothing about posting.
2. Ask: "Post these to social media?", naming what was approved: "the full video". Options: "Yes, make the drafts" (Recommended) and "Not now". Say in one sentence that the draft only waits in Buffer as an unlisted YouTube test and nothing goes live.
3. "Not now": say "Ask me whenever you want it posted" and stop.
4. "Yes, make the drafts": hand over to `cirg-schedule-posts` (open its `SKILL.md` and follow it from its Posting section) naming the recipe (its folder name) and the version just approved, for example "garlic-bread: the full video, version 1" (the `v-N` of the file `apply` made).

## Editing rules

The sections, in order, and each one's length and shots are in `references/full-video-examples.md`; leave out the preheat when the recipe has none. Waits show the timer set, then its last seconds.

Length and shots:

- **2 to 3 minutes**; up to about 3:30 only when the recipe has many steps. `apply` refuses a full video over 3:30 and renders nothing.
- **Shots of 3 to 8s**, at real speed. The one exception is the single top take for prep, up to 30s.
- **Camera**: alternate side and top from shot to shot, unless one take continues.
- **Hard cuts** only. No swipes, fades or speed-ups.
- **Leave out** dead moments: waiting, no hands in frame, repeated takes, a moving camera, an empty pan or board.
- **Open and close on the finished dish.**
- **Shaky shots**: leave `steady` out; `apply` steadies a shot when its camera moves. Set `"steady": false` only for a move the editor wants.

## Editing an existing video

The plan holds every choice, so change only `outputs.full`, then render only the full video. A change to the script's rows is shown, approved, and saved in `full-script.md` first.

| The editor says | Change in `cut-plan.json` | Then run |
| --- | --- | --- |
| make it shorter or longer | remove, trim or add `outputs.full.segments` | `apply <plan> --only=full` |
| the prep is too long | trim the prep take, or use shorter shots | `apply <plan> --only=full` |
| use the other camera for a step | that segment's `angle` and `file` (and start and end) | `apply <plan> --only=full` |
| drop or add a step | remove or add its segments, and its row in the script | `apply <plan> --only=full` |
| a part is too slow | cut a shorter piece of that segment, never a faster speed | `apply <plan> --only=full` |
| something is cut off | that segment's `crop` | `apply <plan> --only=full` |
| a shot is steadied but should move as filmed | `"steady": false` on that segment | `apply <plan> --only=full` |

Never touch the reel or story in the plan, and never run `plan --force`. If the request is vague ("make it better"), ask what is wrong: 1. Too long or too slow 2. A step is missing or in the wrong place 3. The picture is cut off. After rendering, check the parts sheet and tell the editor that the full video has a new version (the old one is kept).
