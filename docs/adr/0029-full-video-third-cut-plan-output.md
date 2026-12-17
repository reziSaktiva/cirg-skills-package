# 0029. Full video: a third cut-plan output, 16:9 at 59.94fps, its own skill, script first

The team's YouTube recipe videos are 2 to 3 minutes, 1920x1080 at 59.94fps, cut from the same side and top footage as the reel and story. We make them as a third output, `full`, in the recipe's existing `cut-plan.json`, rendered by the same `cirg video` commands (`--only=full`) to `output/<recipe>/videos/full/v-N/full.mp4`, and driven by a new skill, `cirg-create-full-videos`. As for the reel, the editor approves a script before the footage is looked at; the script approval covers the cuts.

- **59.94fps, not 30.** The raw clips are 59.94fps, the team's published full videos keep it, and YouTube recommends uploading at the recorded rate. It roughly doubles render time; we accept that for this output only. Encoding stays libx264 with the same settings on every machine (0014); audio is 48 kHz for `full` only. Vertical clips get blurred side bars rather than a hard crop.
- **One plan, not a second one.** The footage, clip list and contact sheets are the same, so the agent watches the footage once. If a reel or story plan already exists, the skill adds `full` to it and leaves the other outputs as approved; versions stay separate per output (0023).
- **A separate skill.** The short-video skill's rules are about vertical video (reel timing, captions, labels, swipes, voice-over to 30s). The full video has its own: sections hero, preheat, ingredients and prep, steps, cook/wait, finish and plate, final hero; hard cuts only; shots of 3 to 8s, one continuous top take up to 30s for prep; camera alternates between shots; waits cut to the timer's last seconds, never sped up.
- **Script first.** The script is one row per section or recipe step (what we see, camera, seconds; on-screen text, narration and sound columns kept for later), saved as `projects/<recipe>/videos/full-script.md` and approved in chat. When the footage lacks a shot the script asks for, the agent shows only the changed rows for approval before rendering.

Version one is the cut alone: each clip steadied and lightly colour graded as in the short videos, joined, with the clips' own sound kept low and even. Version two adds captions and music in place of the clip sound (0031). Voice-over, logo, end card, thumbnail and YouTube chapters come later; chapters arrive with the Buffer upload feature, which owns the description.

## Considered Options

- A separate plan file for `full`: independent of the reel, but the footage would be watched and logged twice.
- A third mode inside `cirg-create-short-videos`: one skill, but its instructions are already long and its vertical rules would have to be fenced off at every step.
- 30fps like the reel: faster renders and one encoder path, but motion looks less smooth than the team's own published videos and than the footage.
- A per-shot script written before seeing the footage: closer to a paper edit, but it guesses at shots that may not exist; the cut plan holds the shots instead.
