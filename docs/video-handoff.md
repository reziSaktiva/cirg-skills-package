# Video skill handoff

**Status: ready for editors (2026-12-16).** The reel (captions, labels, music, swipes, steadying) and the story (approved script, ElevenLabs or Fish Audio voice-over, word-by-word subtitles, music ducked under the voice) are built and merged (#96 to #99). The "unfinished" markers are gone. The sections below are the history of how it got here; where an older section contradicts this one (for example "v1 is silent" or "story captions and voice-over: postponed"), this one wins. Still open: see "Next steps".

Everything needed to continue `cirg-create-short-videos` on another computer. Written 2026-12-07. Decisions are in `CONTEXT.md` (terms) and [ADR 0014](adr/0014-video-engine-bundled-ffmpeg.md); this file is the status and the to-do list.

## What the admin wants

1. The admin puts raw videos in a folder in their working folder: one recipe per folder, with `side/` and `top/` inside.
2. They ask the agent to use the skill on that folder.
3. The agent drops the parts that are not needed (the reel and story have time limits) and merges the rest into a **reel/TikTok** video (at most 100s since 2026-12-15; 59s before) and a **story** video for Instagram/Facebook (at most 30s).

Examples the admin gave (Air Fryer Garlic Bread, both 1080x1920, 30fps): a 59s reel (burned-in yellow step captions, SFX and a whoosh transition, no voice) and a 30s story (voice-over, word-by-word highlighted subtitles). Both open on the finished dish, run through the steps in cooking order, and end on the dish plus "COOKITREALGOOD.COM". They are not in the repo. Their pattern is written down in `skills/cirg-create-short-videos/references/editing-rules.md`.

## Decisions (v1)

- Two separate cuts of the same footage: reel (100s max, 59s before 2026-12-15) and story (30s max, tighter). Not one cut at two lengths.
- v1 is **silent with hard cuts**: no captions, voice-over, SFX, whoosh or end card yet.
- The step-by-step images the admin mentioned are **not** used by the video skill. They go to WordPress later (separate piece of work).
- The agent watches the footage (contact sheets plus scene-change times), writes a reviewable `cut-plan.json`, and `cirg video apply` renders exactly that (same plan-then-apply idea as `cirg images`, ADR 0012). Changes mean editing the plan and rendering again, never re-analysing.
- Output (since ADR 0023): `output/<recipe>/videos/<reel|story>/v-N/<reel|story>.mp4`, H.264, 1080x1920, 30fps, with what made each version in `v-N/assets/`; the cut plan lives in `projects/<recipe>/videos/`.
- One footage folder or a parent folder of many (bulk). Names: skill `cirg-create-short-videos`, command `cirg video`.
- ffmpeg is bundled with the package (`ffmpeg-static`), never the machine's own (ADR 0014).

## What is built (branch `feat/video-edit-command`)

- `src/video/` (`ffmpeg.mjs` probe and run, `plan.mjs` folder finding, plan building and validation, `render.mjs` cropping, segment rendering, joining, contact sheets) and `src/commands/video.mjs` (`plan`, `frames [--rendered]`, `apply [--only=reel,story]`).
- `skills/cirg-create-short-videos/` (`SKILL.md`, `references/cut-plan.md`, `references/editing-rules.md`, `output-README.md`).
- Wiring: `cli.mjs` help and command, `cirg:video` npm script in `init.mjs`, `output/README.md` section, `services.mjs`.
- `test/video.test.mjs` (clips are generated with ffmpeg; no real footage needed). Smoke-tested on the two example videos (vertical H.264 and HEVC).

## Assumptions checked against real raw footage

Written before any real footage existed. The first and second real runs below checked most of them (1080p, no rotation); the 4K/HEVC speed and rotated phone clips are still open:

| Assumption | If wrong |
| --- | --- |
| Clips may be landscape or vertical; landscape is cropped to centre 9:16 (a per-segment `crop` overrides). | Check crops on real footage; maybe default to a smarter focus. |
| Phone videos with rotation metadata are read upright (parsed from `ffmpeg -i`). | Test a rotated phone clip. |
| Clips sort in cooking order by filename; the plan warns when recording time disagrees. | Camera files like `C0001` usually work; otherwise ask the admin. |
| Side and top record the same moment, but the plan never needs them to line up (each segment names one clip). | If they are in sync, the agent could use that to pick angles better. |
| Raw clips may have sound; it is removed. | None. |
| Clips are short enough for a contact sheet at 1 tile per 2s (longer clips use a bigger interval, at most 60 tiles). | Tune `clipSheet`. |
| HEVC/4K phone or camera footage encodes at an acceptable speed with `libx264 -preset medium`. | Time a real 4K clip; try `-preset fast`. |

## First real run (2026-12-08, Air Fryer Garlic Bread, Sony-style `C0xxx.MP4`)

Footage: 3 side + 4 top clips, all 1920x1080, 59.94fps, with audio, 179s in total. `plan`, `frames` and `apply` all worked; reel 55s and story 27s rendered in about 90s on a laptop (1080p source, so 4K speed is still unchecked).

| Assumption | Result |
| --- | --- |
| Landscape is cropped to centre 9:16 | Works. Bowl and plate fit; the air fryer basket and wide hand movements are slightly clipped on the sides. A per-segment `crop` can fix this. |
| Clip order by filename | Correct (C0191 to C0195 follow the cooking order). |
| Recording-time warning | Noise on downloaded files: every file has the copy time, so the warning fires on every folder. See issues below. |
| Audio removed | Works (all clips had sound). |
| Rotation metadata, 4K/HEVC speed | Still unchecked (this footage is 1080p, no rotation). |

Issues found and what was done:

- The recipe was named after the folder given, so a footage folder called `RAW` gave the recipe `raw`. Fixed: generic folder names (RAW, Videos, footage, clips, ...) are skipped and the folder above gives the name.
- `sceneChangesAt` was empty for every clip. Not a bug: `side/C0168` is one continuous camera move with no hard cuts, and a lower threshold only finds noise. Left as is; the contact sheets are the main way to find cuts.
- The "filename order and recording-time order differ" note fired on every downloaded folder. Fixed in two steps: first it only appeared when file times were more than a minute apart, but a slow copy (a 6-minute download) spreads file times too. Now the recording time stored inside each file (`creation_time`, saved as `recordedAt` in the plan) is used; file times are only a fallback for files without it.

## Second real run (2026-12-08, full folder `Air Fryer Garlic Breed`)

21 clips (13 side, 8 top, 517s), all 1920x1080, with a `step by step/` folder of 8 photos (not used by the video skill). Filename order equals recording order. Reel 55s and story 28.5s rendered and checked from contact sheets: both open on the plated bread, run through butter, mixing, spreading, air fryer, temperature, timer, and end on the plate.

Findings:

- Side and top share the camera clock, so `recordedAt` could later be used to pick the angle that was recording at the same moment.
- Several clips are dead takes (e.g. `top/C0193` is 1.5s of an empty board) and the agent skips them by choice; the tool does not filter them.
- Scene detection stays empty on this footage because every clip is one continuous take.

## Comparison with the team's finished videos (2026-12-08)

The editor shared the finished reel (59.2s, HEVC, with captions and SFX) and story (30s, with voice-over). The first silent cuts were compared second by second (1 frame per second contact sheets) and recut to the same section order and timing; `references/editing-rules.md` now describes it.

What differed in the first silent cuts: the hero opening was 3s (the team uses 8s of three close-ups); the preheat step was missing (the team shows it right after the hero); ingredients had 4s each instead of about 1s; the cook timer was 4s instead of 11s; the ending was 5s instead of 8 to 9s. Sources: preheat is `side/C0165`, the cook timer is `side/C0163` then `side/C0164`, and the spoon-covering side shot is `side/C0160`.

Recut result: reel 58.5s and story 29.8s, same sections and timings as the team's videos.

## Decisions on captions and audio (2026-12-08)

Checked against the team's finished reel and story (frames at 1 per second, audio spectrograms):

- **No logo in the team's videos, and none will be added.** The end card is text only (checked, and confirmed by the admin).
- **No whoosh, no separate SFX.** The reel's "sound effects" are the original sound of the raw clips, kept. Earlier notes that said whoosh and SFX were wrong. Reel audio = raw clip sound (per segment) + licensed music. The admin supplies the music files; they go in a package assets folder.
- **Reel captions**: sentence case, yellow-green bold with a thick black outline, lower third; ingredient labels are a yellow "Add" over a white curved label at the top. Temperatures in °C.
- **Story captions and voice-over: postponed.** The story uses °F on purpose (reel °C, story °F). Not decided: human recording or text-to-speech, and how words are timed.
- Caption text is drafted by the agent from the recipe draft and approved in the plan before render.

## Built after the decisions above (branch feat/video-edit-command)

- `src/video/captions.mjs`: caption pictures from the bundled Khula font (outlined paths, same method as the image command): `step` (yellow-green #E8F800, black outline, lower third) and `label` (white, curved near the top, yellow "Add" prefix). The degree sign is drawn as a ring because Khula has none. Sizes were matched by eye to the team's reel; adjust `CAPTION_STYLE` if the editor wants them bigger or smaller.
- Audio in `render.mjs`: every clip plays at its real speed (`validatePlan` refuses `speed`); the reel keeps each segment's own sound (muted with `sound: false`), the story keeps none; one music track per output is trimmed, normalised (`musicLoudness`, default -24 LUFS, or -30 under the story's voice-over), faded and mixed under. A second encode pass always runs, since it puts on the logo as well as the captions and sound, so a reel takes about 2 minutes on a laptop (1080p source).
- `skills/cirg-create-short-videos/assets/music/`: the 28 licensed tracks the admin gave (committed, not gitignored, by the admin's decision; the repo is public, see ADR 0013), with a README of names and lengths.
- Flow: `apply` renders without music, returns `askUser`, the agent asks which track for the reel and for the story (they can differ), sets `music`, applies again.
- Tests in `test/video.test.mjs` (captions, music, sound, validation). Three tests in other files fail on Windows because of path handling (`C:\C:\...`); they predate this work.

## Learning from the legacy reels (2026-12-15)

The editor shared nine older published reels (36 to 96s: banana chips, apple salad, chicken alfredo, chicken florentine, Gigi Hadid pasta, mango pudding, oatmeal smoothies, rosemary chicken, salmon air fryer). They were studied frame by frame and the rules were rewritten for any recipe, not just the garlic bread. Decisions with the admin:

- The garlic bread reel keeps setting the look (fonts, logo top right, end card); the legacy reels teach the cutting.
- Reels may run up to 100s: about 8s of hero + 3.5s per step caption + the ending (12 to 20s for savoury mains, 5 to 9s for drinks and desserts).
- No sound effects for now (the current ones are poor and will be redone); the reel is music only, clip sound muted unless a segment says `"sound": true`.
- Ingredient labels either pile up around a bowl's rim (`rim`) or come one at a time near the top with an optional verb; no amounts.
- New in the renderer: the swipe between two segments (`transition: "swipe"`) and the spinning clock over a wait (caption `style: "clock"`).
- Temperatures in both units, the recipe's unit first. Step captions up to about 45 characters on two lines.
- The reference videos sit flat in `references/` next to a frame sheet each, with `reel-examples.md` holding every timeline. The mp4s stay in the repo (`references/.npmignore`); editors get only the frame sheets.

Not yet tested on new raw footage: the admin will send a new recipe's raw clips for the first full run with these rules.

## Next steps

1. **Try footage that is still unchecked**: 4K or HEVC camera files (encode speed) and a rotated phone clip. Real 1080p footage has already gone through the whole flow twice.
2. **A full run of the finished flow on a new recipe's raw footage**, voice-over included, then fix `references/editing-rules.md` from what the editor says is wrong.
3. **ElevenLabs key in setup.** The story voice-over needs `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` in `.env`, but the setup form and `cirg doctor` do not ask for or check them yet, so a missing key only shows when `voice` runs. `guides/START-HERE.md` tells editors to ask the team lead.
4. **Subtitles for a recorded voice-over.** Only a generated voice-over gets subtitles; a recorded `voiceover.m4a` plays without them.
5. Publish step-by-step images to WordPress (separate task, not part of the video skill).
