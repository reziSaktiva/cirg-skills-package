# The team's full YouTube videos: shot-by-shot breakdown

Studied 2026-12-17 from 1-frame-per-second contact sheets and ffmpeg scene-change times (`select='gt(scene,0.25)'`). Scene detection misses cuts between two shots from the same camera and counts some fast moves as cuts, so shot counts are approximate; the contact sheets are the main source.

## The two sets of files

| Folder | Videos | Style |
| --- | --- | --- |
| `Downloads/full-videos example/` (named by the editor as the examples) | 05 Air Fryer Meatballs, 19 Air Fryer Chicken Drumsticks, 19 Savory Shrimp Fried Rice, 28 Chicken Florentine, Glazed Carrots | **Target style.** No voice-over subtitles. Caption text top-left (ingredient with amount, or the step). Logo and title card in the opening. End card over the blurred dish. |
| `Downloads/Full Video/` | Air Fryer Baked Banana Chips, Air Fryer Meatballs (Full Youtube & SFX), Air Fryer Roast Beef, Lemon Brownies, Miso Salmon (Full Youtube & SFX) | **Older style.** Voice-over with word-by-word yellow/white subtitles, an ingredient flat-lay, a spoken intro and a "subscribe / Instagram / next video" outro. Useful later for the voice-over step, not for version one. |

Contact sheets viewed: Meatballs, Drumsticks, Chicken Florentine, Glazed Carrots (target style); Meatballs SFX, Lemon Brownies (older style). Shrimp Fried Rice: shot timing only.

## Technical facts (ffmpeg probe)

| | Target style (5 videos) | Older style (5 videos) |
| --- | --- | --- |
| Length | 2:00 to 2:49 | 1:58 to 3:15 |
| Picture | 1920x1080, 16:9, **59.94 fps**, H.264 | 1920x1080, 16:9, 30 or 60 fps, H.264 or HEVC |
| Audio | AAC 48 kHz stereo | AAC 44.1 kHz stereo |

The target videos keep the raw footage's 59.94 fps (the raw clips are 59.94 fps, `docs/video-handoff.md`), unlike the reel and story (30 fps).

## Shot timing (target style)

| Video | Length | Shots found | Median shot | Longest shot |
| --- | --- | --- | --- | --- |
| Air Fryer Meatballs | 126 s | 24 | 4.5 s | 14.1 s |
| Air Fryer Chicken Drumsticks | 147 s | 25 | 4.4 s | 19.0 s |
| Savory Shrimp Fried Rice | 140 s | 22 | 5.9 s | 12.5 s |
| Chicken Florentine | 169 s | 38 | 3.3 s | 11.7 s |
| Glazed Carrots | 120 s | 22 | 3.3 s | 29.1 s |

About one cut every 4 to 6 seconds, and hard cuts throughout (no swipes seen). Much of the video is long continuous takes: adding the ingredients is usually **one top-camera take** in which each ingredient goes in one after the other while the caption changes, not one shot per ingredient.

## Section order (the same in all four target videos viewed)

| # | Section | Typical length | What is on screen | Camera |
| --- | --- | --- | --- | --- |
| 1 | **Hero** | 8 to 13 s | 3 or 4 close-ups of the finished dish; the logo and recipe name as a title card for about 2 to 7 s; a fork or tongs touching the dish | side, close |
| 2 | **Preheat** (when the recipe has one) | about 10 s | A gloved finger sets the air fryer or oven; the display goes from setting to "preheating", jumping to the end | side, on the appliance display |
| 3 | **Ingredients and prep** | 25 to 60 s | Ingredients go into the bowl or onto the board one by one, each with its amount in the caption ("1 cup of breadcrumbs", "1 large egg"); then mixing, shown from the top and then the side | top first, side for the mixing |
| 4 | **Steps** | 5 to 15 s each | Each recipe step as one or a few real-speed shots with the step as the caption ("Mix until just incorporated", "With wet hands, form the mixture into 16 evenly sized meatballs") | top and side, alternating |
| 5 | **Cook / wait** | 15 to 30 s | Basket or tray into the appliance, the time set on the display, then a cut to the last seconds of the countdown and "End"; a mid-cook flip or toss when the recipe has one; a doneness check (thermometer) | side, on the display and the basket |
| 6 | **Finish and plate** | 10 to 20 s | Out of the appliance, onto the plate, garnish (with its amount in the caption) | side and top |
| 7 | **Final hero** | 15 to 20 s | Several angles of the plated dish, a slow close-up, a fork or tongs taking a piece | side, close |
| 8 | **End card** | 3 to 5 s | "Follow us for more recipes and visit cookitrealgood.com" over the dish, blurred | — |

## How it differs from the reel (`skills/cirg-create-short-videos/references/editing-rules.md`)

- **Every ingredient and every step appears**, with amounts in the captions. The reel shows ingredients for about 1 s each and labels them without amounts.
- **Shots run at real speed and longer**: whole actions are shown (pouring, mixing, forming every ball), where the reel shows the start of an action and cuts.
- **Waits are shown, not skipped**: the full countdown is cut to its start and its last seconds, and the mid-cook flip and doneness check are kept.
- **Horizontal 16:9 and 59.94 fps**, not cropped to 9:16: the raw clips can be used uncropped.
- **No swipes**, only hard cuts.
- Same look: same set, gloves, plates; the same title card idea and end card text.

## What this means for version one (picture only: no text, music, voice-over, logo, thumbnail)

- The script's sections can follow the table above: hero, preheat, ingredients and prep, steps, cook/wait, finish and plate, final hero, (end card later, with the text step).
- Each script row needs: the section, the recipe step it covers, what must be visible (the subject), the camera (top or side), and a target length. The caption text (ingredient + amount, the step) belongs in the script now, even though text is added to the video later, because it also decides which moment of the footage is used.
- The ingredient rows can map to one continuous top take, so the script must allow one shot to cover several rows.
- A typical result is 2 to 3 minutes with 20 to 40 shots.
