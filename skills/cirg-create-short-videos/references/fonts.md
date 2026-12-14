# Fonts

The team made the reference videos in CapCut; the font names below are the ones CapCut shows in the team's project.

| Text | Where | Font (CapCut name) | File the renderer looks for | Status |
| --- | --- | --- | --- | --- |
| Part titles (step captions) | Reel, lower third, yellow with a black outline | **Montra Regular** (Surplus Type Co.) | a name containing `montra` | In use when the file is there. Size 63 px with letter spacing 0.11 × size, fitted to the reference reel (width within 2 px, same height) |
| Verb above a label ("Add", "Spread") | Reel and story, near the top, yellow | **Montra Regular** | the same file | In use. Size 70 px, letter spacing 0.05 × size, fitted to the reference |
| Ingredient name ("Minced garlic") | Reel and story, near the top, white | **SF Pro** (CapCut "System" on the team's Apple device) | a name starting with `SF-Pro` / `SFPro` (Text Medium preferred, then Medium, Semibold, Bold) | In use: **SF Pro Text Medium**, size 81 px, no extra letter spacing, fitted to the reference reel (same height and width, same stem thickness) |
| Voice-over subtitles | Story, lower third, capitals, key words yellow | **ZY Resolve** (字语字库, shipped inside CapCut) | a name containing `resolve` | No file yet, and the story subtitles are not built yet. Closest free font tested: Poppins 800 |

## Where the files go

The fonts live in the skill's `assets/fonts/` (see the README there); Montra ships there as `Montra-Regular.otf` and SF Pro as `SF-Pro-Text-Medium.otf` (from Apple's SF Pro installer). A file in `fonts/` in the work folder (gitignored) wins over the bundled one, so a computer can use a different copy without changing the package. When a file is missing, `apply` draws that text in the bundled Khula Bold and says which font is missing (`fontsMissing` in its result); tell the editor in one sentence.

The package installs from the GitHub repo, so the fonts reach everyone who can read it: the repo must stay private while it holds them.

## Licences (check before publishing videos)

- **Montra**: the bundled file is the "free for personal use" copy (Befonts, "Personal Use Only"). The team's videos are commercial, so buy a licence from Surplus Type Co. (Creative Market: Desktop $18 per seat) and use that file.
- **SF Pro**: Apple licenses it only for designing apps for Apple platforms and does not allow passing the file on. CapCut on an Apple device draws it through the operating system, which is different from this renderer using the file, and the package passes the file to everyone who installs it. Keep the repo private, and check with Apple's terms before publishing; a free look-alike (Clarity City 500 scored closest) avoids the question.
- **ZY Resolve**: made by the Chinese foundry 字语字库 (`ZY-Resolve-2.ttf`). Free for non-commercial use only; commercial use needs the foundry's written permission, possibly paid. CapCut ships it inside the app.

## How the matches were checked

Words were cut out of the reference frames and compared with the same words drawn in each font. Montra matches the titles and verbs letter for letter (the curled "l", the hooked "y", the spur on the "G"); CapCut adds the letter spacing above. Before the team gave the names, 1,435 Google Fonts were scored; none matched Montra (best 0.67), which fits it being a commercial font. SF Pro Text Medium was picked from the 27 upright SF Pro faces: at the reference height it fills the reference width with no extra spacing, and its stems (8.6 px) match the reference (about 8 px; Semibold is 9.9 px). For the subtitles, Lexend and Kanit (a free pair others use for ZY Resolve) were tried: Lexend is too wide, Kanit squarer; Poppins 800 was closest.
