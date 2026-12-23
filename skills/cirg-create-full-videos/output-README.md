## Full videos

- `output/<recipe>/videos/full/v-1/<recipe>-full.mp4`: the horizontal video for YouTube (1920x1080, 2 to 3 minutes), cut from your side and top clips, with the recipe's words as captions and your chosen music. No voice-over.
- Each one opens with the recipe name in a title box over the dish, has the Cook It Real Good logo top right, and ends with the closing scene: like and subscribe, the Instagram and Facebook names, then the website. A full video made before this gets them the next time you ask for a change to it; the old version is kept.
- `output/<recipe>/videos/full/v-1/<recipe>-full-wo-sounds.mp4`: the same picture with no sound, so you can add your own.
- Every edit you ask for makes a new version (`v-2`, `v-3`, ...) of the full video only. Old versions are kept; the highest number is the newest. A reel or story you already made is never touched.
- `projects/<recipe>/videos/full-script.md`: the script you approved, one row per section or recipe step.
- It shares `projects/<recipe>/videos/cut-plan.json` with the reel and story, so the footage is only looked through once.

To make it, put your raw videos in `footage/<recipe>/side/` and `footage/<recipe>/top/`, then ask your AI agent: "make the full video for this recipe". Your original videos are never changed. Nothing is posted on its own: once you approve the work, your agent can offer to make drafts in Buffer (if you chose the posts job), and nothing is scheduled until you say yes.
