# Fonts

The team made the reference videos in CapCut; the font names below are the ones CapCut shows in the team's project.

| Text | Where | Font (CapCut name) | File the renderer looks for in `fonts/` | Status |
| --- | --- | --- | --- | --- |
| Part titles (step captions) | Reel, lower third, yellow with a black outline | **Montra Regular** (Surplus Type Co.) | a name containing `montra` | In use when the file is there. Size 63 px with letter spacing 0.11 × size, fitted to the reference reel (width within 2 px, same height) |
| Verb above a label ("Add", "Spread") | Reel and story, near the top, yellow | **Montra Regular** | the same file | In use. Size 70 px, letter spacing 0.05 × size, fitted to the reference |
| Ingredient name ("Minced garlic") | Reel and story, near the top, white | **SF Pro** (CapCut "System" on the team's Apple device) | a name starting with `SF-Pro` / `SFPro` (Semibold preferred, then Medium, then Bold) | No file yet: drawn in Khula Bold until it is added |
| Voice-over subtitles | Story, lower third, capitals, key words yellow | **ZY Resolve** (a CapCut font) | a name containing `resolve` | No file yet, and the story subtitles are not built yet |

## Where the files go

Put the font files in `fonts/` in the work folder (the folder with `footage/`, `projects/` and `output/`). `fonts/` is gitignored and is not part of the package: these fonts are licensed, and the repo is public, so **never commit a font file or put one in `skills/`**. When a file is missing, `apply` draws that text in the bundled Khula Bold and says which font is missing (`fontsMissing` in its result); tell the editor in one sentence.

## Licences (check before publishing videos)

- **Montra**: the file in use is the "free for personal use" copy (Befonts, "Personal Use Only"). The team's videos are commercial, so buy a licence from Surplus Type Co. (Creative Market: Desktop $18 per seat) and use that file.
- **SF Pro**: Apple licenses it for designing apps for Apple platforms. CapCut on an Apple device draws it through the operating system, which is different from this renderer using the font file. Ask before relying on it; a free look-alike avoids the question.
- **ZY Resolve**: a CapCut font; its file and licence come from CapCut's supplier, not from a public font site. Find out from CapCut whether it can be used outside the app.

## How the matches were checked

Words were cut out of the reference frames and compared with the same words drawn in each font. Montra matches the titles and verbs letter for letter (the curled "l", the hooked "y", the spur on the "G"); CapCut adds the letter spacing above. Before the team gave the names, 1,435 Google Fonts were scored; none matched Montra (best 0.67), which fits it being a commercial font.
