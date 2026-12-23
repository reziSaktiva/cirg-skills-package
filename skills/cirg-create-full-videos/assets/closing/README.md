# Closing scene pictures

The closing scene of every full video (ADR 0037), drawn by us in the style of the team's Beef Stir Fry video.

| File | Shows |
| --- | --- |
| `card.png` | the like, subscribe, get notified and share card |
| `social.png` | @cookitrealgood and facebook.com/cookitrealgood, each with its icon |
| `website.png` | For more recipes, visit: COOKITREALGOOD.COM |

Do not edit them by hand. They are drawn by `scripts/draw-closing-scene.mjs` in the package repo, with the bundled Khula font; where each goes and when is in `src/video/closing.mjs`. To change one, change those, run `node scripts/draw-closing-scene.mjs` and commit the pictures. A changed picture makes a full video's picture be rendered again.
