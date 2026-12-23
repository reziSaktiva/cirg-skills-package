# 0036. The full video also holds a silent video

Status: accepted (amends ADR 0034, 0031 and 0029)

ADR 0034 gave each reel and story version a complete video and a video without sounds, and left the full video as one file. The editor wants every video type to work the same way.

- A full-video version holds `<recipe>-full.mp4` (the complete video) and `<recipe>-full-wo-sounds.mp4`, instead of one `full.mp4`. Posting uses the complete video. A version that already holds `full.mp4` is still found and never rewritten.
- The full video without sounds is completely silent: no music and no clip sound, even on a segment that says `sound: true`. Its captions and picture are those of the complete video, copied without encoding again when both are made together.
- It never waits for music. Until the music is chosen it is the only file in the version; applying again completes the same `v-N` by adding the sound to this file's picture. Within a version the picture is rendered again only when its cuts, captions, footage, the package version or the silent file itself changed (`assets/picture.json`); a new version always renders it.

## Considered Options

- Keep the clip sound in the video without sounds. Rejected by the editor: "without sounds" should mean silent, ready for any song.
