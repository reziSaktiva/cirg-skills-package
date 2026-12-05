# Brand fonts

Shipped with the skill so `npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git#v0.2.0 init` installs everything the image command needs (ADR 0013). Expected files:

| Role | Font | File |
| --- | --- | --- |
| Titles, tiktok line | Lovelo | `Lovelo-Black.otf` (or the weight used in the team's examples) |
| Script caption | Ms Madi | `MsMadi-Regular.ttf` |
| Website | Khula | `Khula-ExtraBold.ttf` (`Khula-Bold.ttf` also included) |
| Ingredient labels | Gabriola | `Gabriola.ttf` |

Licences:
- Ms Madi and Khula: open licence (SIL OFL), free to redistribute.
- Lovelo (Fontfabric Free Font EULA 2.0): free for personal and commercial work, but the EULA forbids redistributing the font files without the foundry's written consent. Only Lovelo Black is included; the Line weights are not used.
- Gabriola: Microsoft font, not redistributable.

The repo and npm package must stay private. Before sharing the package outside the team, get Fontfabric's written consent for Lovelo and replace Gabriola.
