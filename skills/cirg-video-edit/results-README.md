# Recipe videos

Each recipe gets its own folder here: `videos/<recipe-name>/`.

- `reel.mp4`: the longer video for Reels and TikTok (up to 59 seconds), with captions, the footage's sound and music.
- `story.mp4`: the shorter video for Instagram and Facebook stories (up to 30 seconds).
- `cut-plan.json`: the choices (which clips, where to cut, which camera). The agent changes this when you ask for an edit.
- `frames/`: small contact sheets of your raw clips, used to choose the cuts.

The story has no voice-over or subtitles yet. Music is added after the videos are made: the agent asks you which track each video should have.

To make them, put your raw videos in a folder with a `side` and a `top` folder inside, and ask your AI agent: "use cirg-video-edit on this folder".

Your original videos are never changed and nothing is uploaded. It is safe to delete a recipe folder; you can make it again.
