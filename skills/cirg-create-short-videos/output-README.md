## Recipe videos

- `output/<recipe>/videos/reel/v-1/reel.mp4`: the video for Reels and TikTok (up to 59 seconds), with captions, the footage's sound, music and sound effects.
- `output/<recipe>/videos/story/v-1/story.mp4`: the video for Instagram and Facebook stories (up to 30 seconds), with the voice-over when there is one.
- Every edit you ask for makes a new version (`v-2`, `v-3`, ...) of only the video that changed. Old versions are kept; the highest number is the newest.
- `v-N/assets/`: what made that version: the cut parts of your clips (`clips/`), the music track, the sound effects (`sfx/`), the voice-over, the captions (`captions.json`, `subtitles.srt`) and the cut plan it was made from.
- `projects/<recipe>/videos/cut-plan.json`: the agent's choices (which clips, where to cut). `frames/` holds small contact sheets of your clips, used to choose the cuts.

To make them, put your raw videos in `footage/<recipe>/side/` and `footage/<recipe>/top/` (and the recorded voice-over as `footage/<recipe>/voiceover.m4a`), then ask your AI agent: "make the reel and story for this recipe". Your original videos are never changed and nothing is uploaded.
