# 0023. Recipe-first folders: footage, projects, output; images and videos are versioned

The work folder is organised per recipe, not per tool. The recipe folder name is the focus keyword in lowercase with hyphens (`air-fryer-garlic-bread`) and is the same in three places:

- `footage/<recipe>/`: the team's raw photos, `side/` and `top/` clips and recorded voice-over. The tools only read it.
- `projects/<recipe>/`: working material, overwritten in place: `keyword.md` (the approved keyword's full row), `draft/draft.json` (the source of truth the draft is validated and sent from), `images/crop-plan.json` and its render report, `videos/cut-plan.json` and clip contact sheets. Keyword runs cover many keywords, so their files live in `projects/keyword-research/<stamp>/`.
- `output/<recipe>/`: finished work. `output/keywords-research.md` is the index of every keyword checked (one line each; it replaced `keyword-results.csv`). `article-draft.md` (or `.docx` / `.pdf`) is overwritten on revision. Images and videos are versioned: `images/<type>/v-N/<type>.jpg` and `videos/<type>/v-N/<type>.mp4`, with the assets that made each version in `v-N/assets/` (for images the source photo, crop and text; for videos the clip parts, music, sound effects, voice-over, captions and a copy of the cut plan). `images/contact-sheet.jpg` shows the newest version of each type.

A render makes a new version only for the types it actually renders; old versions are never deleted, and the highest `v-N` is the latest (no "latest" copy). A failed render leaves no empty version. `projects/<recipe>/` is created for approved keywords only; rejected keywords are only a line in the index. `results/` and `drafts/` are gone; `footage/`, `projects/` and `output/` are gitignored, and `logs/` and `reference/` are unchanged. The video skill gains the story's voice-over (a file in the footage folder) and a bundled `assets/sfx/` folder, because both are assets a version must keep. The type names are the existing image roles and the video outputs `reel` and `story`.

Supersedes the `results/<tool>/` paths in 0009, 0010, 0012 and 0016.

Rejected: keeping per-tool `results/` folders (an editor works recipe by recipe, and one recipe's work was spread over four folders); versioning plans and the article draft (they are working files; the finished images and videos are what editors compare); a "latest" copy beside the versions (a second file that can drift); migrating old `results/` folders (the team starts fresh).
