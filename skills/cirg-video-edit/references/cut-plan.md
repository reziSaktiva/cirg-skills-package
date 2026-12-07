# cut-plan.json

`npm run cirg:video -- plan <folder>` writes one per recipe to `results/videos/<recipe>/cut-plan.json`. You fill the `segments`; `apply` reads it. Times are seconds in the original clip.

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
      "segments": [
        { "angle": "side", "file": "C0012.mp4", "start": 41.0, "end": 45.5 },
        { "angle": "top", "file": "C0007.mp4", "start": 3.2, "end": 8.0, "speed": 1 },
        { "angle": "side", "file": "C0010.mp4", "start": 10.0, "end": 250.0, "speed": 8, "crop": { "left": 700, "top": 0, "width": 1215, "height": 2160 } }
      ]
    },
    "story": { "maxSeconds": 30, "segments": [] }
  }
}
```

| Field | Meaning |
| --- | --- |
| `clips` | Every clip and its facts. Do not edit. `width` and `height` are as the picture is seen (a phone video turned on its side is already swapped). |
| `outputs.reel`, `outputs.story` | Each has `maxSeconds` (do not change) and `segments`, played in the order written. An empty list means that video is not made. |
| `segments[].angle`, `file` | A clip from `clips`. |
| `segments[].start`, `end` | Seconds in the clip to keep. `0 <= start < end <= clip duration`. |
| `segments[].speed` | Optional, default 1. From 0.25 to 8. A segment adds `(end - start) / speed` seconds to the video. |
| `segments[].crop` | Optional `{ left, top, width, height }` in the clip's pixels. Default: the largest centred 9:16 area. Any shape is scaled to 1080x1920, so give it a 9:16 shape (width : height = 9 : 16) or the picture will stretch. |
| `notes` | Warnings from `plan`. Do not edit. |

The total of all segments of an output must not pass its `maxSeconds`; `apply` refuses to render otherwise. Output: `reel.mp4` and `story.mp4`, H.264, 1080x1920, 30fps, no sound.
