---
name: cirg-create-full-videos
description: Turn an editor's raw side and top cooking videos and the final recipe into the full YouTube video (16:9, 1920x1080, 2 to 3 minutes, hard cuts, the recipe's words as captions, music), after the editor approves a script. Also changes a full video already made, and gives an older one captions and music. Use when an editor asks for the full video, the YouTube video, or the horizontal video of a recipe.
---

# CIRG Create Full Videos

The user is a content editor, not a developer: plain English, no raw JSON, command output or tool names unless asked; explain any problem in one sentence with what to do. You read the recipe, write the script, watch the footage, choose what to keep and write the cut plan. The `cirg video` command cuts, joins and exports exactly what the plan says. You never change the original videos. Posting the finished video is the job of `cirg-schedule-posts`, which you offer in Step 8 and which sends nothing until the editor says yes. One recipe per run.

Vertical reels and stories belong to `cirg-create-short-videos`; use it when the editor asks for those. Both skills share one recipe folder, one footage folder and one cut plan.

## What the full video is

A cut of the recipe for YouTube: 1920x1080 at the footage's own 59.94 frames a second, 2 to 3 minutes. Each clip is lightly colour graded, and steadied when its camera moves, exactly as in the reel. The recipe's own words are written top-left as captions, and music plays in place of the clips' own sound. Vertical clips show whole over blurred side bars.

It has no voice-over, title card, logo, end card, thumbnail or YouTube chapters. Offer none of them; when the editor asks for one, say in one sentence that the full video does not have it yet.

## Files

| File | Use |
| --- | --- |
| `references/full-video-examples.md` | The team's published full videos: section order, shot lengths, a sample script. Open it before writing the script; it is the style reference. |
| `../cirg-create-short-videos/references/cut-plan.md` | The `cut-plan.json` format and every field. `outputs.full` has the same segment fields as the reel. |
| `../cirg-create-short-videos/SKILL.md` | The footage conventions (`side/` and `top/` folders, `footage/<recipe>/`) and how the contact sheets are read. |
| `../cirg-create-short-videos/assets/music/README.md` | The bundled tracks: file names, lengths, season notes. |

## Asking questions

Ask as `../cirg-create-short-videos/SKILL.md` describes under "Asking questions": one question per message, clickable options, the recommended one first.

## Step 0. Pick the mode

| Mode | When | Do |
| --- | --- | --- |
| New video | No `output/<recipe>/videos/full/` yet. | Steps 1 to 8. |
| Upgrade | A full video was made and `outputs.full` in the plan has no `captions` (version one). Takes priority over Edit. | "Upgrading a version one full video". |
| Edit | A full video with captions exists and the editor wants a change. | "Editing an existing video". |

If the editor gives a folder holding several recipes, ask which one first.

## Step 1. Get the footage and the recipe

Get the two items as the short-video skill's Step 1 does: the raw footage folder (sorted into `side/` and `top/`) and the final recipe. Ask only for what is missing, one at a time. There is no title to ask for: the recipe name is the folder name written as a title.

## Step 2. Write the script and get it approved

Open `references/full-video-examples.md`, then write the script from the recipe: one row per section or recipe step, in the order of its sections. Show it as a table with these columns: **#, Section, Recipe step, What we see, Seconds, On-screen text, Narration, Sound**. "What we see" names the subject and the camera (side or top) of the shots wanted; one top take may cover several rows (ingredients going in). Fill "On-screen text" with the row's captions, as under "Captions". Leave Narration and Sound empty. Add the target total under the table.

Save it as `projects/<recipe>/videos/full-script.md` (the file holds the table and the target total). Send the table as a chat message too, then ask "Happy with this script?" with options "Yes, make the video" (Recommended) and "Change something (tell me which rows)". On a change, fix those rows, save, and show the whole script again. Repeat until approved. The footage stays untouched until then. The approval covers the cuts and the captions: the editor is not asked about either again before rendering.

## Captions

The captions are the recipe's own words, so that the video and the article never disagree. Write each word for word, in ALL CAPS, ending in a full stop, amounts and temperatures as the recipe gives them: `15 G UNSALTED BUTTER, MELTED.`

- **Every** ingredient with its amount, **every** step, the preheat temperature and the cook time (over the wait) has a caption. Check them off against the recipe before showing the script.
- **No caption** on the opening hero. Mixing shots and the end of a countdown may have none.
- **The garnish** caption sits on the final plate shot.
- **Several in one row** (the ingredients in one top take): write them in the order they go in, separated by ` / `.
- **Length:** a caption has at most 3 lines of about 36 capitals each, so one over about 95 characters may not fit. Shorten only such a step. First split it at a sentence or phrase break into two captions shown one after the other, which keeps every word, when its shots last about 4s for each. Otherwise cut asides and doneness colour ("if you like", "in the meantime") and keep the recipe's verbs, amounts, temperatures and times. The script shows the words exactly as they will appear; say which rows you shortened.

## Step 3. Plan and watch the footage

1. No `projects/<recipe>/videos/cut-plan.json` yet: run `npm run cirg:video -- plan <folder>` (the `--` is needed). Read `notes` and `needsInput`; if the order note says filename order and recording time differ, ask which is the cooking order.
2. A plan exists because a reel or story was made: keep it. Add `"full": { "maxSeconds": 210, "segments": [] }` under `outputs` if it is missing. The plan's clips and the contact sheets in `projects/<recipe>/videos/frames/` are already there: open them and skip the `frames` command. Reel and story stay as approved; the plan is never made again with `--force`.
3. Run `npm run cirg:video -- frames <planFile>` unless the sheets exist. Open every sheet (the tile at row `r`, column `c`, both from 0, is at second `(r * 6 + c) * secondsPerTile`). Note for each clip what it shows, when, the camera, where it is dead, the moments the rules ask for (the timer set, its last seconds and "End", the preheat display, the plated dish), and the clips you will not use and why. You report them in Step 6.

## Step 4. Choose the cuts

Fill `outputs.full.segments` (the format in `cut-plan.md`) so each script row gets its footage. For each segment name its `subject` first (what the row is about there), then pick the moment that shows it. Vertical clips need no `crop`: they show whole over blurred side bars. Landscape clips fill the frame; give a `crop` only to bring a subject closer or clear of a caption, in 16:9. Leave out dead moments and start a hand-held shot after the camera settles; `apply` steadies shaky shots by itself. Hard cuts only: a `transition` on a `full` segment is refused. Keep the total under 3:30.

Then time the captions on the footage, in `outputs.full.captions`: every caption of the script, each with `text`, `start` and `end` only. Times are seconds of the **finished** video: the length of the segments before, plus the moment in the clip minus the segment's `start`. A caption starts at the cut that shows its subject and ends at the next one (it fades by itself): a step stays about 4 to 9s. In the top take of the prep, each ingredient caption starts as that ingredient goes in and ends where the next starts. Leave `outputs.full.music` as it is: Step 5 asks.

**Jump-cut the prep take**, as the team's videos do: one segment per ingredient from the same clip, 2 to 4s each, starting just before the ingredient goes in and ending once it is in. Leave out the still bowl between two ingredients, so no caption sits on a picture where nothing happens. An ingredient caption then lasts as long as its segment.

**Keep a long caption off the food.** A three-line caption covers about the top third of the picture, from the left across most of its width. Where the bowl rim, tray or food of a landscape clip reaches into it, give that shot a slightly tighter 16:9 `crop` taken from higher in the picture, so the subject sits lower and the food stays whole. Where that cannot work (a vertical clip, or food that would be cut off), split a step's caption into two shown one after the other (every word kept, about 4s each) or pick another moment.

When the footage lacks a shot the script asks for (a step not filmed, a camera that did not see it): change the script, not the video behind the editor's back. Show only the changed rows (cut, merge, or the other camera) and get "Yes" before you carry on.

## Step 5. Render, choose the music and check

The first render takes several minutes; tell the editor so before you start. Adding the music afterwards is quick, because the picture is not rendered again. The music comes first and the check after it, because the parts sheet is made from the complete video, which needs its music.

1. Run `npm run cirg:video -- apply <planFile> --only=full`. With no music set it writes only the **video without sounds** `<recipe slug>-full-wo-sounds.mp4` (no sound at all) into `output/<recipe>/videos/full/v-N/` and answers with the music question (`askUser`, `musicChoices`). If the editor already named a track or asked for no music, set `outputs.full.music` before this first run instead.
2. Ask the music question, under "Music", and set `outputs.full.music`.
3. Run the same `apply` command again (change only `music` before this run, so it stays quick). The same `v-N` gets its **complete video** `<recipe slug>-full.mp4`, which the editor reviews and posts (posting uses the complete video, never the video without sounds).
4. Run `npm run cirg:video -- frames <planFile> --rendered` and open the `full` parts sheet: a picture from the middle of each shot, plus one for each caption the shot pictures miss; `parts` lists the captions on each. Check each shows its `subject` clearly, no empty pan or board, the first and last pictures are the finished dish, no cut starts or ends mid-action, no prep shot lingers on a still bowl, nothing important is cut off, the waits show the timer set and then its last seconds. Check every caption is readable, does not cover the subject, and names what is on screen (each ingredient caption, the ingredient going in). A caption over its subject: change that shot's `crop` or moment. Fix the plan and render again with `--in-place` until all of it holds.

A new `v-N` is for a change the editor asked for; `--in-place` fixes a problem you found yourself. If `apply` lists `problems`, fix the plan and run again; `failed` says why it failed. A caption it says needs too many lines changes the approved words: show the editor the changed rows and get "Yes". If it lists `checkSteadied` or `fixShake`, handle them as in the short-video skill's Step 7; when a shot was moved (`movedTo`), shift its captions by as much.

### Music

Offer up to three tracks from `musicChoices.tracks`, all of them long enough for this video: ones that suit the recipe, leaving out any whose `note` says it is out of season today. Fewer fit, offer fewer. Add "My own track". With bundled tracks in the question, tell the editor `musicChoices.licence` word for word. Offer "no music" only when the editor asked to go without: then set `"music": false`, which keeps the clips' own sound.

- **None long enough** (`tracks` is empty): offer their own track, or the clips' own sound only.
- **Their own track:** copy it into `music/` in the work folder (make the folder if it is not there; m4a, mp3, aac, wav or mp4) and set its file name. Never copy it into the package: an update removes it. It gets no licence warning. A track is never looped: when `apply` says it is shorter than the video, give both lengths and ask for another.

## Step 6. Summary

Tell the editor: the **clips used** in order (file, view), the **clips not used** with one short reason each, one or two sentences on what the video shows and its length, the captions you shortened or split, the music, and where both files are (and the version). When `apply` put `licence` next to the video, repeat that sentence word for word beside the file.

## Step 7. Get the video approved

Show the finished video (the complete one): play it in the chat session. If you cannot show a video there, give a clickable path to the saved file. Do not ask before the editor has seen it.

Ask "Happy with the full video?" with options "Yes" (Recommended) and "I want to change something". On the second, go to "Editing an existing video". Repeat until yes.

On yes, log it: `npm run cirg:log -- add videos --title="<recipe name>" --type=full --status=done --path=<the complete video file> --notes="<anything the editor should know, or leave out>"`. Use `--status="partly done"` if the editor stopped before approving. Never show the editor the command; at most say "I added this to your log".

## Step 8. Offer posting

Right after the log line of Step 7, offer to post the video just approved, once per run ("Editing an existing video" and its new approval do not ask again), following `references/handover.md` in `cirg-schedule-posts` for the readiness check, the question and the hand-over. Skip it when the editor stopped before approving. Name "the full video", and say the draft only waits in Buffer as an unlisted YouTube test. Hand over the recipe and the `v-N` of the file `apply` made, for example "garlic-bread: the full video, version 1".

## Editing rules

The sections, in order, and each one's length and shots are in `references/full-video-examples.md`; leave out the preheat when the recipe has none. Waits show the timer set, then its last seconds.

Length and shots:

- **2 to 3 minutes**; up to about 3:30 only when the recipe has many steps. `apply` refuses a full video over 3:30 and renders nothing.
- **Shots of 3 to 8s**, at real speed. The one exception is the top take for prep, up to 30s in all, jump-cut into one shot of 2 to 4s per ingredient.
- **Camera**: alternate side and top from shot to shot, unless one take continues.
- **Hard cuts** only. No swipes, fades or speed-ups.
- **Leave out** dead moments: waiting, no hands in frame, repeated takes, a moving camera, an empty pan or board.
- **Open and close on the finished dish.**
- **Shaky shots**: leave `steady` out; `apply` steadies a shot when its camera moves. Set `"steady": false` only for a move the editor wants.

## Upgrading a version one full video

Every full video now has captions and music, and `apply` refuses one without captions.

1. Get the final recipe and the footage (Step 1). Fill the "On-screen text" column of `projects/<recipe>/videos/full-script.md` as under "Captions" (write the script as in Step 2 when the file is missing), show the whole script and get "Yes".
2. Check the existing `outputs.full.segments` against the script on the contact sheets (run `frames` if they are gone): every ingredient and every step must be visible inside a cut, since a version one take may end before the last ingredient goes in. Jump-cut its prep take as in Step 4. Where something is missing or the take is re-cut, change that cut, show the editor the changed rows and get "Yes".
3. Time the captions onto the cuts as in Step 4. Make the change the editor asked for, if any, in the same pass.
4. Set `outputs.full.music` to `null` and carry on from Step 5, without `--in-place`: the old version is kept and the upgrade is a new one.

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
| change a caption's words | that caption's `text`, and its script row | `apply <plan> --only=full` |
| a caption comes too early, too late or goes too fast | that caption's `start` and `end` | `apply <plan> --only=full` |
| use this other track | `outputs.full.music` (their own: see "Music") | `apply <plan> --only=full` |
| suggest other music | `"music": null` | `apply <plan> --only=full`, ask as under "Music", set it, apply again |
| louder or quieter music | `outputs.full.musicLoudness` (default -10, up to -6; higher is louder) | `apply <plan> --only=full` |
| no music | `"music": false` (the clips' own sound plays) | `apply <plan> --only=full` |

Captions are timed on the finished video, so after trimming, adding or removing a segment, move every later caption by the same amount. A video made longer than its track is refused: ask for another track.

Never touch the reel or story in the plan, and never run `plan --force`. If the request is vague ("make it better"), ask what is wrong: 1. Too long or too slow 2. A step is missing or in the wrong place 3. The picture is cut off. After rendering, check the parts sheet as in Step 5, report the licence sentence as in Step 6, and tell the editor that the full video has a new version (the old one is kept).
