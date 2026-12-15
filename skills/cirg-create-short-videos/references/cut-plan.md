# cut-plan.json

`npm run cirg:video -- plan <folder>` writes one per recipe to `projects/<recipe>/videos/cut-plan.json`. You fill the `segments`; `apply` reads it and writes each video as a new version, `output/<recipe>/videos/<output>/v-N/<output>.mp4`, with what made it in `v-N/assets/` (`clips/`, the music, `sfx/`, the voice-over, `captions.json`, `subtitles.srt`, `cut-plan.json`). Times are seconds in the original clip.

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
      "maxSeconds": 59,
      "captions": [
        { "start": 0, "end": 3, "text": "Air Fryer Garlic Bread" },
        { "start": 14, "end": 15.5, "style": "label", "prefix": "Add", "text": "Softened butter" }
      ],
      "music": "lazy-river.m4a",
      "musicLoudness": -24,
      "segments": [
        { "angle": "side", "file": "C0012.mp4", "start": 41.0, "end": 45.5 },
        { "angle": "top", "file": "C0007.mp4", "start": 3.2, "end": 8.0 },
        { "angle": "side", "file": "C0010.mp4", "start": 10.0, "end": 13.0, "crop": { "left": 700, "top": 0, "width": 1215, "height": 2160 } }
      ]
    },
    "story": { "maxSeconds": 30, "segments": [], "voiceover": "voiceover.m4a", "sfx": [{ "file": "whoosh.m4a", "at": 21.4 }] }
  }
}
```

| Field | Meaning |
| --- | --- |
| `clips` | Every clip and its facts. Do not edit. `width` and `height` are as the picture is seen (a phone video turned on its side is already swapped). |
| `outputs.reel`, `outputs.story` | Each has `maxSeconds` (do not change) and `segments`, played in the order written. An empty list means that video is not made. |
| `segments[].angle`, `file` | A clip from `clips`. |
| `segments[].start`, `end` | Seconds in the clip to keep. `0 <= start < end <= clip duration`. |
| `segments[].crop` | Optional `{ left, top, width, height }` in the clip's pixels. Default: the largest centred 9:16 area. Any shape is scaled to 1080x1920, so give it a 9:16 shape (width : height = 9 : 16) or the picture will stretch. |
| `segments[].steady` | Optional, default `false`. `true` steadies a hand-held shot (gently, zoomed in 8%). Leave it off for tripod shots. |
| `segments[].pan` | Optional `{ left, top }`, only with a `crop`: where the crop ends. The crop slides there in a straight line over the segment. |
| `outputs.<name>.captions` | Optional list of captions, times in seconds of the finished video. Each: `text` (required; `\n` breaks a line, long text wraps by itself), `start` and `end` (`0 <= start < end <= video length`), `style` (`step`, the default: yellow bold in the lower third; `label`: white text curved near the top, for an ingredient; or `subtitle`: a story subtitle, written by `cirg video voice`, with `highlight` the number of the spoken word from 0), `prefix` (only with `label`: the small yellow word above it, for example `Add`), `effect` (optional, only `"zoom-out"`: the text starts 1.3x larger and shrinks into place over 1s; use it on COOKITREALGOOD.COM). Captions may overlap in time: a label and a step caption can show together. |
| `outputs.<name>.music` | Optional file name from `skills/cirg-create-short-videos/assets/music/` (see the README there). Left out or `null`: no music. The track is trimmed to the video, faded in (1s) and out (2s). |
| `outputs.<name>.musicLoudness` | Optional, default -24 (LUFS), or -30 when the output has a voice-over; between -60 and -10. Higher is louder. Sound effects peak about 3 louder than the -24 music. |
| `outputs.<name>.sfx` | Optional list of sound effects: `file` from `skills/cirg-create-short-videos/assets/sfx/` (see the README there), `at` (the second in the finished video where it starts), `volume` (optional, 0 to 2, default 1). |
| `outputs.story.script` | The approved story voice-over text, as one string. `cirg video voice` reads it aloud. Story only. |
| `outputs.story.voiceover` | The voice-over file in the footage folder (`sourceDir`), like `voiceover.m4a`, `VO take 2.mov` or the generated `voiceover-elevenlabs.mp3`. `plan` fills it when it finds one; `null` means no voice-over. It plays from the start of the story; anything longer than the story is cut. Story only. |
| `segments[].sound` | Optional. `false` mutes that segment's own sound in the reel. Set it to `false` on every reel segment: the team's videos use sound effects instead of clip sound (the default changes later). |
| `notes` | Warnings from `plan`. Do not edit. |

The total of all segments of an output must not pass its `maxSeconds`; `apply` refuses to render otherwise. A segment adds `end - start` seconds: every clip plays at normal speed, and a `speed` field is refused. Output: `reel.mp4` and `story.mp4`, H.264, 1080x1920 (Full HD), 30fps, each clip colour graded (and steadied where `steady` is set), with the logo top right. The reel keeps each segment's own sound unless `sound` is `false` (set it on every segment for now); the story has no clip sound. Either has a sound track only if it has `music`, sound effects, a voice-over (story) or clips with sound (reel). Titles and verbs use Montra and ingredient labels SF Pro Text Medium, from the skill's `assets/fonts/` or `fonts/` in the work folder (see `fonts.md`); a font whose file is missing is drawn in the bundled Khula Bold, and the result's `fontsMissing` says which font is missing. A character the font lacks gives a plain error (with Khula the degree sign is drawn separately and works).
