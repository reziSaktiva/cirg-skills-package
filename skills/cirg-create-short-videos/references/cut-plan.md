# cut-plan.json

`npm run cirg:video -- plan <folder>` writes one per recipe to `projects/<recipe>/videos/cut-plan.json`. You fill the `segments`; `apply` reads it and writes each video as a new version, `output/<recipe>/videos/<output>/v-N/<recipe slug>-<output>.mp4`, with what made it in `v-N/assets/` (`clips/`, the music, the voice-over, `captions.json`, `subtitles.srt`, `cut-plan.json`). Times are seconds in the original clip.

```json
{
  "recipe": "air-fryer-garlic-bread",
  "sourceDir": "footage/air-fryer-garlic-bread",
  "notes": [],
  "clips": [
    { "angle": "top", "file": "C0007.mp4", "duration": 84.2, "width": 3840, "height": 2160, "fps": 30, "hasAudio": true }
  ],
  "outputs": {
    "reel": {
      "maxSeconds": 100,
      "captions": [
        { "start": 0, "end": 3, "text": "Air Fryer Garlic Bread" },
        { "start": 14, "end": 15.5, "style": "label", "prefix": "Add", "text": "Softened butter" },
        { "start": 20, "end": 26, "style": "label", "prefix": "Add", "text": "Paprika", "rim": { "x": 540, "y": 900, "radius": 400, "angle": -100 } },
        { "start": 21, "end": 26, "style": "label", "text": "Salt", "rim": { "x": 540, "y": 900, "radius": 400, "angle": -50 } },
        { "start": 30, "end": 31.2, "style": "clock" }
      ],
      "music": "lazy-river.m4a",
      "musicLoudness": -24,
      "segments": [
        { "angle": "side", "file": "C0012.mp4", "subject": "finished plate, fork lifting a bite", "start": 41.0, "end": 45.5 },
        { "angle": "top", "file": "C0007.mp4", "subject": "lemon juice pouring into the bowl", "start": 3.2, "end": 8.0, "transition": "swipe" },
        { "angle": "side", "file": "C0010.mp4", "subject": "oven dial set to 200", "start": 10.0, "end": 13.0, "crop": { "left": 700, "top": 0, "width": 1215, "height": 2160 } }
      ]
    },
    "story": { "maxSeconds": 30, "segments": [], "voiceover": "voiceover.m4a" },
    "full": { "maxSeconds": 210, "segments": [] }
  }
}
```

| Field | Meaning |
| --- | --- |
| `clips` | Every clip and its facts. Do not edit. `width` and `height` are as the picture is seen (a phone video turned on its side is already swapped). |
| `outputs.reel`, `outputs.story`, `outputs.full` | Each has `maxSeconds` (do not change) and `segments`, played in the order written. An empty list means that video is not made. `full` is the 16:9 YouTube video of `cirg-create-full-videos`: its segments have the same fields as the reel's, with the differences under "The full video" below. A plan without `outputs.full` is valid: `apply` skips it. |
| `segments[].angle`, `file` | A clip from `clips`. |
| `segments[].subject` | Required: what the shot must show clearly, named before the shot is picked ("carrots pouring into the bowl", "oven dial and red light", "finished plate"), or `"empty beat"` for the pause before the plate. See "Subject" in `editing-rules.md`. |
| `segments[].start`, `end` | Seconds in the clip to keep. `0 <= start < end <= clip duration`. |
| `segments[].crop` | Optional `{ left, top, width, height }` in the clip's pixels. Default: the largest centred 9:16 area (in `full`, 16:9, see below). In the reel and story any shape is scaled to 1080x1920, so give it a 9:16 shape (width : height = 9 : 16) or the picture will stretch. |
| `segments[].steady` | Optional. Left out: `apply` checks the raw clip and steadies the shot only if its camera moves. `true`: always steadied. `false`: kept as filmed (a move the editor wants). Steadying zooms in 5 to 15%, as much as the shot needs, and may move a shot that still shakes to the steadiest stretch of the same length within 1.5s (see "No shake" in `editing-rules.md`). |
| `segments[].pan` | Optional `{ left, top }`, only with a `crop`: where the crop ends. The crop slides there in a straight line over the segment. |
| `segments[].transition` | Optional, only `"swipe"`: the team's whip pan from the segment before into this one (0.2s out, 0.2s in, sliding left with a sideways blur). Never on the first segment; both segments must last at least 0.4s. Left out: a hard cut. The video keeps its length. |
| `segments[].sound` | Optional, default `false`: the clip's own sound is muted. `true` plays it under the music in the reel, only when the editor asks. On a reel with `"music": false` every segment plays it unless it says `false`. The story never plays clip sound. |
| `outputs.<name>.captions` | Optional list of captions, times in seconds of the finished video. Each: `text` (required; `\n` breaks a line, long text wraps by itself), `start` and `end` (`0 <= start < end <= video length`), `style` (`step`, the default: yellow bold in the lower third; `label`: white text curved near the top, for an ingredient; `subtitle`: a story subtitle, written by `cirg video voice`, with `highlight` the number of the spoken word from 0; or `clock`: the team's spinning blue clock in the middle of the picture, over a wait, 0.5 to 3s, only `start` and `end`), `prefix` (only with `label`: the yellow verb above it, for example `Add`), `rim` (only with `label`: the label runs along a bowl seen from above instead of near the top, see below), `effect` (optional, only `"zoom-out"`: the text starts 1.3x larger and shrinks into place over 1s; use it on COOKITREALGOOD.COM). A step caption whose whole text is `COOKITREALGOOD.COM` is drawn in SF Pro Text Medium instead of Montra, in the same yellow and outline. Captions may overlap in time: a label and a step caption can show together, and rim labels pile up around the bowl. |
| `captions[].rim` | `{ x, y, radius, angle }`. `x`, `y`: the bowl's centre and `radius`: the circle the letters stand on, all in pixels of the finished 1080x1920 video; set the radius about 60px inside the rim so the label sits on it. `angle`: where the middle of the label is, in degrees, 0 at the top of the bowl, negative to the left, -110 to 110 (further round, the label would read upside down). Rim labels are drawn at two thirds of the top label's size. To turn a clip's pixel into the video's: `video x = (clip x - crop.left) * 1080 / crop.width`, the same for y with `top` and `height` (without a `crop`, a landscape clip keeps its full height and a centred width of height x 9 / 16: for 1920x1080, left 657, width 606, top 0, height 1080). `apply` refuses a label whose middle is within 200px of the picture's edge, and fails the video when either end of a label would leave the picture (a big bowl filmed close runs past the sides: keep its labels near the top, angles closer to 0). Check the result on the rendered frame sheet and move the circle if it is off. |
| `outputs.<name>.music` | A file name from `skills/cirg-create-short-videos/assets/music/` (see the README there), or of the editor's own track in `music/` in the work folder. The reel always needs one, and so does a story without a voice-over: left out or `null`, `apply` makes the video and asks for a track (`askUser`). `false` (reel and full video only, when the editor asks for no music): the clips' own sound plays instead, evened out and kept low. The full video needs music or `false`: with neither, `apply` makes only the video without sounds and asks (`askUser`, `musicChoices`), see "The full video". The track is trimmed to the video, faded in (1s) and out (2s; 2.5s on the full video). Under a voice-over it dips whenever the voice speaks. |
| `outputs.<name>.musicLoudness` | Optional, default -24 (LUFS), or -28 when the output has a voice-over (the voice is levelled to -16); between -60 and -10 (full video: default -10, up to -6). Higher is louder. |
| `outputs.<name>.sfx` | Sound effects: leave empty for now (the team is redoing them). The field takes `file` from `skills/cirg-create-short-videos/assets/sfx/`, `at` (the second in the finished video) and `volume` (0 to 2). |
| `outputs.<name>.script` | The approved voice-over text, as one string. `cirg video voice` reads it aloud. The story always has one; the reel only when the editor asks for a voice-over on it. |
| `outputs.<name>.voiceover` | The voice-over file in the footage folder (`sourceDir`), like `voiceover.m4a`, `VO take 2.mov` or the generated `voiceover-elevenlabs.mp3` (story) and `voiceover-reel-elevenlabs.mp3` (reel). `plan` fills the story's when it finds one; `null` means none yet (the complete story waits for one), `false` means the editor chose a story without one. It plays from the start of the video, levelled to -16 LUFS; anything longer than the video is cut. |
| `notes` | Warnings from `plan`. Do not edit. |

The total of all segments of an output must not pass its `maxSeconds`; `apply` refuses to render otherwise. A segment adds `end - start` seconds: every clip plays at normal speed, and a `speed` field is refused. Output: per reel or story a complete video `<recipe>-reel.mp4` / `<recipe>-story.mp4` and a video without sounds (no music, no voice-over, no sound effects) `<recipe>-reel-wo-sounds.mp4` / `<recipe>-story-wo-sounds.mp4`, rendered together into one `v-N` folder (the complete reel waits for `music`, the complete story for a `voiceover` file or `"voiceover": false` plus `music`; `"music": false` on the reel means no music on purpose; `apply --in-place` re-renders the newest version instead of making a new one), each H.264, 1080x1920 (Full HD), 30fps, 44.1 kHz sound, each clip colour graded (and steadied where its camera moves), with the logo top right; and for the full video `<recipe>-full.mp4` and `<recipe>-full-wo-sounds.mp4` (completely silent), 1920x1080 at 59.94fps, 48 kHz sound, graded and steadied the same way, with its own smaller logo top right (ADR 0037). Before joining, `apply` checks every shot's raw clip for shake and steadies the shaky ones; `steadied` in its result lists each with its shake before and after. After each video it checks for a cut between two shots of one view framed a little apart (it looks like the camera shook). A jolt, or a shot that still shakes after steadying twice, is a sentence in that video's `shake`, and `fixShake` says to fix them; the video is still made. Clip sound is muted unless a reel segment says `"sound": true` (or the reel has `"music": false`); the story never plays it, and the full video plays it only with `"music": false` (music replaces it). A video has a sound track only if it has `music`, a voice-over or clip sound. Titles and verbs use Montra and ingredient labels SF Pro Text Medium, from the skill's `assets/fonts/` or `fonts/` in the work folder (see `fonts.md`); a font whose file is missing is drawn in the bundled Khula Bold, and the result's `fontsMissing` says which font is missing. A character the font lacks gives a plain error (with Khula the degree sign is drawn separately and works).

## The full video

`outputs.full` is made by `apply --only=full` into `output/<recipe>/videos/full/v-N/<recipe slug>-full.mp4`, with a silent `<recipe slug>-full-wo-sounds.mp4` beside it. Its segments take the fields of the reel's (`angle`, `file`, `subject`, `start`, `end`, `crop`, `pan`, `steady`) with these differences:

| | `full` |
| --- | --- |
| Frame | 1920x1080 at 59.94fps, 48 kHz sound. |
| Length | `maxSeconds` 210 (3:30); `apply` refuses a longer plan and renders nothing. The 2 to 3 minute target is the skill's. |
| `crop` | Default: the largest centred 16:9 area. Give a landscape clip a 16:9 crop, or the picture stretches. On a vertical clip, a crop narrower than 16:9 (or none) is drawn whole in the middle over blurred side bars instead of being cut to a strip. |
| `transition` | Refused: hard cuts only. |
| Title | **Required.** `outputs.full.title` is the recipe name as approved in the script. It opens the video in the **title box** (ADR 0037): black capitals (the tool capitalises) in Oswald on a pale pink box in the centre, as wide as the name, on up to 2 lines. The box appears 0.25s in and goes at the first cut. The plan check refuses a `full` output with no title or one that needs a third line, and renders nothing. |
| Opening scene | The first segment holds the title box: it must be at least 2s long, and no caption may start before it ends. The plan check names a caption that does, with the time it may start from. |
| Closing scene | Over the last 12s, on every full video; the tool times it from the end, so there is no plan field and no way to turn it off. 12 to 9s before the end the like, subscribe, get notified and share card pops in and out on the left; 8 to 5s the names @cookitrealgood and facebook.com/cookitrealgood slide in lower left and fade out; the last 3s "For more recipes, visit: COOKITREALGOOD.COM" fades into the centre and stays, while the picture under it (not the logo) darkens to half. **No caption may be on screen in the last 12s:** the plan check names each one that is, with the time it must end by, and renders nothing. The video is as long as its segments. |
| Logo | Top right for the whole video, 226 px wide, 34 px from the right edge and 22 px from the top. It is drawn by the tool; there is no plan field. |
| Music | `outputs.full.music` is a file name from the music folder, or `false`. The music replaces the clips' own sound: the clips are muted (a segment's `"sound": true` is ignored), and the track starts at its beginning, is levelled to about -10 LUFS (`musicLoudness` may go up to -6), fades in over 1s and out over the last 2.5s. **A track is never looped:** the plan check refuses one shorter than the video, naming both lengths, and renders nothing. |
| No music set | `apply` writes only the video without sounds into the version; applying again with `music` set completes the same `v-N`. Its answer has `waiting`, `askUser` and `musicChoices` (`videoSeconds`, `tracks`: only the bundled tracks at least as long as the video, each with `file`, `title`, `length` and its season `note`, and `licence`). The agent offers up to three in season, or the editor's own track (copied first into `music/` in the work folder, which an update never touches), then sets `music` and applies again. When no bundled track is long enough, `tracks` is empty and the ask offers the editor's own track or the clip sound only. |
| `"music": false` | Version one's sound: the clips' own sound plays low and even, in every segment. A segment with `"sound": false` is muted. |
| Licence | The bundled tracks' licence for YouTube is not recorded. `apply` puts `licence` (the warning text) next to the written `full` video when a bundled track was used, and `musicChoices.licence` in the ask; the agent passes it on word for word. A track the editor added (one not in the README table) gets none. |
| Captions | **Required.** `outputs.full.captions` holds the recipe's own words from the approved script, each with only `text`, `start` and `end` (seconds of the finished video; no `style`, `prefix`, `rim` or `effect`). Drawn in capitals, white with a soft shadow, top-left (x 110, caps about 47 px from y 84, lines 94 px apart) in Google Sans Flex ExtraBold, fading in over 0.4s and out over 0.2s. A long caption wraps at word breaks onto up to 3 lines about 1,500 px wide (`\n` breaks a line). Several captions may fall inside one segment. The plan check refuses a `full` output without captions, a caption that starts before or ends after the video, one that needs a fourth line, and one with a single word too wide for a line (it would reach the logo), and renders nothing. |
| Parts sheet | `frames --rendered` adds a picture for each caption that the segment pictures do not show, lists the `captions` on each, and lays them out 4 per row (`partsPerRow`). The first segment's picture shows the title box and lists the `title`. One picture each shows the card, the social names and the website, named by `closing`. |
| Not on the full video | `sfx` and `voiceover`: the plan check names each one it finds in `outputs.full` and renders nothing. |
