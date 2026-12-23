# Video fonts

The team's CapCut fonts for the short videos, and the fonts of the full video. See `../../references/fonts.md` for which font goes on which text and the licences.

| File | Font | Used for |
| --- | --- | --- |
| `Montra-Regular.otf` | Montra Regular (Surplus Type Co.) | part titles, the verb above a label |
| `SF-Pro-Text-Medium.otf` | SF Pro Text Medium (Apple) | ingredient labels |
| `GoogleSansFlex-ExtraBold.ttf` | Google Sans Flex ExtraBold (Google, SIL Open Font License) | story subtitles (not built yet); a ZY Resolve file (name containing `resolve`) wins if added |
| `Oswald-Variable.ttf` | Oswald, variable weight, drawn at 560 (The Oswald Project Authors, SIL Open Font License, `Oswald-OFL.txt`) | the full video's title box; from github.com/google/fonts `ofl/oswald`, unchanged but for its file name |

The renderer finds a font by its file name. A file in `fonts/` in the work folder wins over one here; any font that is missing is drawn in the bundled Khula Bold.

**Licences:** Oswald is free to ship and to use commercially (SIL Open Font License; keep `Oswald-OFL.txt` with it). Google Sans Flex is free to ship and to use commercially (SIL Open Font License). Montra and SF Pro ship with the package only because the repo is private to the team. Never make the repo public while it holds those two.

- **Montra:** this file is the "free for personal use" copy. Buy a licence from Surplus Type Co. for the team's commercial videos, and replace this file with the licensed one.
- **SF Pro:** from Apple's SF Pro installer. Apple licenses it for designing apps for Apple platforms and does not allow passing the file on; check its terms before the videos are published.
