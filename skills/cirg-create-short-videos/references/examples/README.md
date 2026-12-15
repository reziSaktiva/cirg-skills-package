# Reference videos

The team's finished Air Fryer Garlic Bread videos: the target look for every reel and story. `references/editing-rules.md` was measured from them; read it for the rules. Use these files to check a detail the rules leave open: a caption's look, a cut's rhythm, the end card.

| File | What it is |
| --- | --- |
| `air-fryer-garlic-bread-reel.mp4` | The reel, 59s: step captions (yellow, black outline, lower third), curved ingredient labels with a yellow "Add", clip sound, music, a whoosh on the whip pan before the plated dish, the end card. |
| `air-fryer-garlic-bread-reel-frames.jpg` | One frame every 2 seconds of the reel, 6 per row, left to right then down. |
| `air-fryer-garlic-bread-story.mp4` | The story, 30s: a tighter cut with the recorded voice-over (US units, 360°F) and word-by-word subtitles in capitals with key words in yellow, curved ingredient labels, the end card. |
| `air-fryer-garlic-bread-story-frames.jpg` | One frame every second of the story, 6 per row. |

Open the frame sheets first: an agent cannot watch the videos. For a closer look at one moment, run `npm run cirg:video -- frames` on a plan whose clip is one of these files, or cut a single frame with the bundled ffmpeg.

The videos are re-encoded copies (H.264, 1080x1920, 30fps, the originals' sound) so the package stays small; sizes and positions match the originals.
