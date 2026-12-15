# Sound effects

Short effects for reel and story videos. Neither video keeps the clips' own sound, so these stand in for it: one on each action people expect to hear, starting on the frame the action happens. Add them to an output in `cut-plan.json` as `"sfx": [{ "file": "sizzle.m4a", "at": 12.4 }]`: `at` is the second in the finished video where the effect starts, `volume` is optional (0 to 2, default 1). Every effect used is copied into the version's `assets/sfx/`.

| File | Length | Use |
| --- | --- | --- |
| `sizzle.m4a` | 2.0s | Food or butter hitting a hot pan, or food sizzling in the basket. |
| `chop.m4a` | 2.4s | A knife chopping on a board (three chops). |
| `egg-crack.m4a` | 1.6s | An egg cracked on a bowl or a pan. |
| `pour.m4a` | 3.6s | A liquid poured into a bowl or a glass. |
| `stir.m4a` | 3.0s | A spoon stirring in a bowl. |
| `spread.m4a` | 3.3s | A knife spreading butter or a spread on bread. |
| `crunch.m4a` | 1.4s | The bite into crispy food, usually in the ending. |
| `air-fryer-basket.m4a` | 1.3s | The air fryer basket pushed in or pulled out. |
| `appliance-beep.m4a` | 0.2s | A button pressed on a machine's display. |
| `timer-ding.m4a` | 0.7s | The timer ending, or the finished dish revealed. |
| `plate-down.m4a` | 0.6s | A plate set down on the table. |
| `whoosh.m4a` | 0.6s | A fast cut or a whip pan between two shots (the team's reel has one just before the plated dish). Start it about 0.2s before the cut. |
| `pop.m4a` | 0.7s | An ingredient label or a caption appearing. Use sparingly. |

## Source and licence

All come from Pixabay under the [Pixabay Content License](https://pixabay.com/service/license-summary/): free for commercial use, no credit needed. Each was cut to one effect, faded in and out, and levelled to the same peak loudness (-21 LUFS momentary), about 3 louder than the default music, so each one stands out a little from the music and none jumps out.

| File | Pixabay page | By |
| --- | --- | --- |
| `sizzle.m4a` | [Sizzle](https://pixabay.com/sound-effects/film-special-effects-sizzle-104894/) | freesound_community |
| `chop.m4a` | [Knife and chopping board](https://pixabay.com/sound-effects/film-special-effects-knife-and-chopping-board-306657/) (3.65s to 6.0s) | Martsfx |
| `egg-crack.m4a` | [Egg Crack](https://pixabay.com/sound-effects/film-special-effects-egg-crack-362042/) | u_xg7ssi08yr |
| `pour.m4a` | [Pouring Water](https://pixabay.com/sound-effects/film-special-effects-pouring-water-191999/) | Universfield |
| `stir.m4a` | [stirring bowl](https://pixabay.com/sound-effects/household-stirring-bowl-63259/) (1.1s to 4.1s) | freesound_community |
| `spread.m4a` | [Spreading Toast (Knife Butter)](https://pixabay.com/sound-effects/household-spreading-toast-knife-butter-19909/) (0.65s to 3.9s) | freesound_community |
| `crunch.m4a` | [bite in crunchy bread](https://pixabay.com/sound-effects/film-special-effects-bite-in-crunchy-bread-46216/) (0.5s to 1.9s) | freesound_community |
| `air-fryer-basket.m4a` | [Putting food in an air fryer](https://pixabay.com/sound-effects/film-special-effects-putting-food-in-an-air-fryer-46254/) (8.3s to 9.6s) | freesound_community |
| `appliance-beep.m4a` | [Air Fryer, Beep, Single](https://pixabay.com/sound-effects/musical-beepappl-cu-air-fryer-beep-single-nicholas-judy-tdc-488441/) | designerschoice |
| `timer-ding.m4a` | [Ding](https://pixabay.com/sound-effects/film-special-effects-ding-402325/) | DRAGON-STUDIO |
| `plate-down.m4a` | [Placing plate on hard table](https://pixabay.com/sound-effects/placing-plate-on-hard-table-sequence-449928/) (0.3s to 0.9s) | OxidVideos |
| `whoosh.m4a` | [Simple Whoosh](https://pixabay.com/sound-effects/film-special-effects-simple-whoosh-382724/) | DRAGON-STUDIO |
| `pop.m4a` | [Pop](https://pixabay.com/sound-effects/film-special-effects-pop-402324/) | DRAGON-STUDIO |

To add an effect, put an `.m4a`, `.mp3` or `.wav` file here, add a row to both tables, and keep it to one short effect at the same loudness.
