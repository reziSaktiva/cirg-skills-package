## Recipe videos

- `output/<recipe>/videos/reel/v-1/<recipe>-reel.mp4`: the complete video for Reels and TikTok (up to 100 seconds), with captions, ingredient labels and music. Next to it, `<recipe>-reel-wo-sounds.mp4` is the same video with no music, for adding trending audio in the platform.
- `output/<recipe>/videos/story/v-1/<recipe>-story.mp4`: the complete video for Instagram and Facebook stories (up to 30 seconds), with the voice-over. Next to it, `<recipe>-story-wo-sounds.mp4` has no voice-over and no music.
- A new version (`v-2`, `v-3`, ...) appears only when you ask for a change; it holds both videos again. Old versions are kept; the highest number is the newest. You post the complete video; the `-wo-sounds` one is for you.
- `v-N/assets/`: what made that version: the cut parts of your clips (`clips/`), the music track, the voice-over, the captions (`captions.json`, `subtitles.srt`) and the cut plan it was made from.
- `projects/<recipe>/videos/cut-plan.json`: the agent's choices (which clips, where to cut). `frames/` holds small contact sheets of your clips, used to choose the cuts.

To make them, put your raw videos in `footage/<recipe>/side/` and `footage/<recipe>/top/` (and the recorded voice-over as `footage/<recipe>/voiceover.m4a`), then ask your AI agent: "make the reel and story for this recipe". Your original videos are never changed. Nothing is posted on its own: once you approve the work, your agent can offer to make drafts in Buffer (if you chose the posts job), and nothing is scheduled until you say yes.
