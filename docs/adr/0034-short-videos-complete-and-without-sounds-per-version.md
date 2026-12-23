# 0034. Each short-video version holds a complete video and a video without sounds

Status: accepted

Rendering a reel or story used to make a video without its music or voice-over first, and fixing that made another `v-N`. The editor ended up with a "no music" version and a "no voice-over" version and could not tell which was finished.

- **Two videos per type, one render.** A reel and a story each make the **complete video** (`<recipe>-reel.mp4`, `<recipe>-story.mp4`) and the **video without sounds** (`<recipe>-reel-wo-sounds.mp4`, `<recipe>-story-wo-sounds.mp4`: no music, no voice-over) in the same `v-N` folder, so they always match. The editor reviews and posts the complete video; the one without sounds is for adding trending audio in the platform, and its path is told to the editor.
- **The complete video waits for its audio.** It is not rendered until the reel has its music or the story its voice-over, or the editor chose to go without. Meanwhile `apply` makes only the video without sounds and says what it waits for; applying again completes the same `v-N`.
- **A new `v-N` only for a revision the editor asks for.** A problem the agent finds in its own check is fixed with `apply --in-place`, which rewrites the newest version, so no failed or half-way version is left behind. Every version folder has the same shape.
- **The full video is unchanged.** It stays `full.mp4`, with no video without sounds (ADR 0029 and 0031 still hold). Changed by ADR 0036.

## Considered Options

- Render the video without sounds first and the complete video as a new version once the audio exists. Rejected: that is the confusion this fixes.
- Make a new `v-N` for every render. Rejected: the agent's own fixes would leave versions the editor never asked for.
- Keep one video and let the editor remove the sounds. Rejected: it cannot be done without a re-render, and the two must match.
