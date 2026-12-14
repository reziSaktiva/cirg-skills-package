# Sound effects

Short effects for reel and story videos, on top of the clips' own sound and the music. Add them to an output in `cut-plan.json` as `"sfx": [{ "file": "whoosh.m4a", "at": 47.6 }]`: `at` is the second in the finished video where the effect starts, `volume` is optional (0 to 2, default 1). Every effect used is copied into the version's `assets/sfx/`.

| File | Length | Use |
| --- | --- | --- |
| `whoosh.m4a` | 0.7s | A fast cut or a whip pan between two shots (the team's reel has one just before the plated dish). Start it about 0.2s before the cut. |
| `pop.m4a` | 0.15s | An ingredient label or a caption appearing. Use sparingly. |

Both were made for this package (generated noise and tone), so they need no licence. To add a new effect, put an `.m4a`, `.mp3` or `.wav` file here and add a row to this table.
