# Versions and file names

Every `apply` makes two videos of each type (reel, story) in the same render, in the same `v-N` folder, so they always match. What made them is kept in `v-N/assets/`.

| File | What it is |
| --- | --- |
| `<recipe slug>-reel.mp4`, `<recipe slug>-story.mp4` | The **complete video**: the reel with its music, the story with its voice-over. This is the one the editor reviews and posts. |
| `<recipe slug>-reel-wo-sounds.mp4`, `<recipe slug>-story-wo-sounds.mp4` | The **video without sounds**: no music, no voice-over, so the editor can add trending audio in the platform. Never waits for audio, never posted automatically; you tell the editor its path. |

The full video (`cirg-create-full-videos`) makes the same pair, `<recipe slug>-full.mp4` and `<recipe slug>-full-wo-sounds.mp4`. Its video without sounds is completely silent, and its complete video waits for its music (or `"music": false` for the clips' own sound).

## When each video is made

- The complete reel is not rendered until it has its music, and the complete story until it has its voice-over, or the editor chose to go without: `"music": false` on the reel, `"voiceover": false` and a music track on the story.
- Until then `apply` makes only the video without sounds and says what it waits for (`askUser`). Once the audio is ready, apply again: the same `v-N` gets its complete video.
- A new `v-N` is made only when the editor asks for a change after seeing the videos, and it holds both videos again.
- A problem you find in your own check is fixed by rendering again with `--in-place`: the newest version is rewritten, so no failed or half-way version is left behind.

The clips' own sound is covered in `clip-sound.md`.
