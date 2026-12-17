# 0031. Full video version two: the recipe's words as captions, music in place of the clip sound

The team's target full videos (`Downloads/full-videos example/`, measured 2026-12-17) are captioned top-left in the recipe's own words and play a loud song the whole way through, with no kitchen sound heard under it. Version two of `full` (0029) copies both: captions and music ship together, and `cirg-create-full-videos` is updated in place. A version one plan opened again is brought up to version two, and `apply` refuses a `full` output without captions. Voice-over, title card, logo, end card and thumbnail stay out.

- **Captions are the recipe's words, not a summary.** Every ingredient with its amount, every step, the preheat and the cook time, in all caps with the full stop, as the examples do ("CONTINUE ROASTING FOR ANOTHER 10-12 MINUTES, OR UNTIL..."). A step is shortened only when it would need a fourth line, and the editor sees it in the script, whose On-screen text column now carries the captions, so one approval covers them. No caption in the opening hero; the garnish caption sits on the final plate shot. In the one top take, each ingredient caption changes as that ingredient goes in.
- **The examples' place and timing, a bundled font.** White with a soft drop shadow, left at x 110, first line's caps at about y 84, caps about 47 px, 94 px between lines, up to 3 lines about 1,500 px wide; fade in over 0.4 s from the cut, out over 0.2 s to the next. The examples' hand-drawn font is not in the package, so captions use Google Sans Flex ExtraBold, already bundled for story subtitles.
- **Music replaces the clip sound, at about −10 LUFS.** The examples sit at −8 to −12 LUFS with nothing under the song, about 14 dB louder than our reel music (−24). The clips are muted, the track fades in over 1 s and out over the last 2 to 3 s, and the `musicLoudness` limit is widened for `full`. Clip sound only stays possible when the editor asks.
- **A track is never looped.** The agent suggests three tracks from `assets/music/` at least as long as the video, in season, fewer when fewer fit; the editor may bring their own, copied into `assets/music/`, and is asked for another if it is too short. A hard loop seam under two to three minutes of video is audible, and 22 bundled tracks already cover a 2:10 video (5 cover 3:30).
- **A licence warning, not a licence check.** Nobody has recorded whether the bundled tracks' licence covers YouTube long-form. The agent says so once when it suggests them and again in the final report; the editor's own track gets no warning.

## Considered Options

- Music under the clip sound, as first planned: keeps the sizzle, but the examples have none, and it would not match the team's channel.
- Short captions written by the agent: easier to read, but the examples show the recipe's full text, and rewording drifts from the published recipe.
- A licence check before any music, with a "YouTube OK" mark per track: safest, but it would block version two on a person; the team chose a warning.
- Looping short tracks with a crossfade: more tracks to choose from, but new mixing code for a case the bundled tracks rarely need.
- Bundling the examples' own (CapCut) font: the closest match, but its file and licence are not available.
- Keeping caption-free version one plans renderable: no change for old plans, but two kinds of full video would go out.
