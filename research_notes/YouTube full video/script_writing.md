# Writing the script for a full YouTube recipe video: research notes

Accessed: 2026-12-17 (all web sources). Scope: the script for the team's horizontal (16:9) YouTube recipe video of about 2 to 3 minutes. The agent writes the script from the final recipe after the footage is filmed, the editor approves it, and the agent then uses the script's visual cues to pick clips. Music, voice-over, on-screen text, logo and thumbnail come later. Technical specs, chapters, loudness and voice-over vendors are covered in `youtube_full_video.md` in this folder and are not repeated here.

Trust levels used on every claim:

- **Primary**: YouTube's own Help Center or official blog, or a vendor's own documentation about its own product.
- **First-hand practitioner**: a production organisation or a working producer describing its own method, and the team's own published videos and skill files.
- **Secondary**: textbooks, trade-press summaries, tool vendors writing about general practice, blogs. Content-farm blogs are labelled as such.
- **Unconfirmed**: could not be checked against a source.

**The team's five example videos** (the editor's `full-videos example` folder) were measured locally on 2026-12-17 with the repo's bundled ffmpeg: duration, scene-change cuts (threshold 0.3 on a 15 fps, 320 px proxy) and contact sheets of three of them (Air Fryer Meatballs, Chicken Florentine, Glazed Carrots). The cut detector misses jump cuts inside the same framing, so the shot counts below are lower bounds and the average shot lengths are upper bounds. The sound of the examples was not analysed. These measurements are marked **First-hand practitioner (team example, measured)**.

## Key findings

1. **YouTube's own rule for the opening is "deliver the promise fast".** Its Help Center tells creators to "Ensure your intro delivers on the promise made by your thumbnail and title" and to "Keep your intro concise" ([YT Help 16559650](https://support.google.com/youtube/answer/16559650?hl=en), Primary). YouTube Analytics measures the intro as the share of viewers still watching after 30 s ([YT Help 9314415](https://support.google.com/youtube/answer/9314415?hl=en), Primary). For how-to videos YouTube's Creator Playbook advises opening with a "sneak peek" of the finished product and names Food Wishes previewing the dish ([YouTube blog, 2011](https://blog.youtube/creator-and-artist-stories/youtube-creator-playbook-tips-first-15/), Primary but old). The team's examples already do this: every one opens on the plated dish with the title for about 5 to 9 s.
2. **The team's examples define the structure better than any outside source.** All five run 2:00 to 2:49, are 1920x1080 at 59.94 fps, have no presenter on camera (hands only) and no separate ingredients section. They follow one order: hero (finished dish and title, about 5 to 9 s), preheat when there is an appliance, steps in cooking order with a caption per step, the long wait skipped by showing the timer set and then its last seconds, a doneness check, an empty beat, then 15 to 26 s of plated dish and a fork or knife "bite" with the end card ("Follow us for more recipes and visit cookitrealgood.com"). This is the reel's section order, stretched (First-hand practitioner, team example, measured).
3. **Shots in the examples average about 5 to 6 s, roughly twice the reel's 3 s.** Detected cuts: 18 to 34 per video, so about 4.8 to 6.4 s per shot at most. A 2 to 3 minute video therefore has room for roughly 20 to 35 shots, close to the 15 to 50 shots a Virginia Tech Extension guide gives for a food demo ([VCE FST-429NP, 2022](https://pubs.ext.vt.edu/FST/fst-429/fst-429.html), First-hand practitioner).
4. **The two-column audio/visual (A/V) script is the right family of format, extended into a table.** Broadcast and commercial production put pictures in one column and sound (narration, music, effects) in the other, line by line ([StudioBinder](https://www.studiobinder.com/blog/av-script-template), Secondary). The Virginia Tech food-video guide uses exactly that shape as its shot list: Narration | Shots | Done ([VCE FST-429NP](https://pubs.ext.vt.edu/FST/fst-429/fst-429.html), First-hand practitioner). For this team a one-row-per-shot table (section, step, what we see, camera, seconds, words, on-screen text, sound, source clip) is readable by an editor and precise enough to drive clip picks.
5. **Because the team films first, the script is really a "paper edit".** Documentary editors log existing footage with timecodes, then write the story as text that cites source clips and timecodes, and get it approved before the timeline is touched ([Reduct](https://reduct.video/blog/paper-edits-for-documentary-filmmakers), Secondary, vendor; [Rev](https://rev.com/blog/how-to-edit-videos-using-transcription), Secondary, vendor). Television news teaches the same order for words over pictures: choose the pictures, then write the words to them ([Television News, 4th ed., ch. 7, O'Reilly](https://www.oreilly.com/library/view/television-news-4th/9780240516158/xhtml/13_Chapter_07.xhtml), Secondary). Implication: the agent should watch the footage before finalising visual cues, or write the storyline first and fill the visual cues after a footage log, rather than inventing shots the camera never took.
6. **Write narration at about 2.5 to 3 words per second, and leave room for the pictures.** Broadcast writing uses about 3 words per second (180 per minute) as the timing rule for writing to pictures (Boyd, *Broadcast Journalism*, 6th ed., ch. 17, [O'Reilly](https://www.oreilly.com/library/view/broadcast-journalism-6th/9780240810249/xhtml/ch17.xhtml), Secondary). The team's own story scripts are 55 to 65 words for about 27 s, about 2.2 words per second (`skills/cirg-create-short-videos/references/editing-rules.md`, First-hand practitioner). A cooking video with quiet stretches over sizzling or stirring will sit well below that average over its whole length; a 2.5-minute video at 40 to 60% talk time is roughly 150 to 270 words (an estimate, not sourced).
7. **For text-to-speech, write amounts and units as they should be spoken, or check them.** ElevenLabs recommends expanding abbreviations and units before generation ("100km" to "one hundred kilometers"), and says smaller models may misread numbers ([ElevenLabs normalization](https://elevenlabs.io/docs/best-practices/prompting/normalization), Primary). The page does not cover temperatures or "°F"; how each voice reads "400°F (200°C)" is Unconfirmed. The team rule already in use: on screen, both units with the recipe's unit first; spoken, the recipe's unit only.

## Q1. Structure of an effective recipe video on YouTube

### What YouTube says

| Point | Source | Trust |
| --- | --- | --- |
| The intro should deliver what the thumbnail and title promise; keep it concise and "get straight to providing that value". Build "anticipation and curiosity". No length or pacing rule is given. | [YT Help 16559650](https://support.google.com/youtube/answer/16559650?hl=en) | Primary |
| The Intro metric is the share of viewers still watching after the first 30 s. A high value means the opening matched the thumbnail and title. If top moments come late, move compelling content earlier; dips show where viewers leave or skip. | [YT Help 9314415](https://support.google.com/youtube/answer/9314415?hl=en) | Primary |
| First 15 s: grab attention immediately, make clear early what the video is about, tease the rest; branding later ("A flashy intro may look cool, but it's not the star"). For how-to videos show a "sneak peek" of the finished product; Food Wishes is cited for previewing the dish. Author: Ryan Nugent, 2011-08-27. | [YouTube blog](https://blog.youtube/creator-and-artist-stories/youtube-creator-playbook-tips-first-15/) | Primary, but 15 years old |
| Hooks: start with a question; tell viewers what they will see ("Within the first five seconds the viewer knows exactly what this video will be"); a cold open that jumps into the action. 2014-06-24. | [YouTube blog](https://blog.youtube/creator-and-artist-stories/four-tips-to-hook-your-viewers-on/) | Primary, old |
| A specific hook length (often quoted as 8, 10 or 15 s) and figures like "most creators lose 20% in 15 s". | vidIQ and similar blogs | Secondary (tool vendor / content farm). Not in any YouTube page found: Unconfirmed |
| Anything from YouTube Culture & Trends or Creator Insider specific to cooking-video structure. | Searched; nothing found | Unconfirmed |

### What the team's examples do

Measured from the contact sheets (First-hand practitioner, team example, measured):

| Section | Air Fryer Meatballs (2:06) | Chicken Florentine (2:49) | Glazed Carrots (2:00) |
| --- | --- | --- | --- |
| Hero: finished dish, title over it, one fork shot | 0 to about 9 s | 0 to about 7 s | 0 to about 8 s |
| Preheat (display, temperature caption in both units) | about 9 to 20 s | none (stovetop) | not on the sheet |
| Prep and mixing steps, one caption each | about 20 to 62 s | about 8 to 45 s (butterfly, season, dredge) | about 8 to 40 s |
| Cooking steps | basket loading about 62 to 73 s | sear, sauce, spinach, return chicken, about 45 to 140 s | tray, oven, toss mid-bake, about 40 to 95 s |
| Long wait | timer set to 12:00, cut to 0:02 | captions say how long ("4-5 minutes per side") | caption "another 10-12 minutes, or until ..." |
| Doneness check | thermometer, caption "... internal temperature reaches 165°F (74°C)" | caption "... until the chicken is cooked through and the sauce has thickened slightly" | tray out, caramelised |
| Empty beat | empty board (about 75 s) and empty counter (about 102 s) | none seen | none seen |
| Plate, garnish, bite | about 103 to 126 s (about 22 s) | about 141 to 169 s (about 28 s) | about 95 to 120 s (about 25 s) |
| End card | "Follow us for more recipes and visit cookitrealgood.com" over a plate shot | (not read on the sheet) | (not read on the sheet) |

Notes:

- **No ingredients section.** None of the three shows an ingredient line-up; each ingredient is shown as it goes in, with its step caption. This matches the reel rules (`editing-rules.md`). Whether to add one is an open decision below.
- **No presenter, no spoken intro.** The hook is purely visual (hero dish + title). When a voice-over arrives later, the first line of narration becomes part of the hook.
- **Reveal and tasting.** The ending is long (15 to 28 s): several plate angles, a garnish, a fork or knife cutting a piece. That is where the "taste" moment lives in a hands-only format.
- **Call to action.** Only the end card; no "subscribe" line was seen. Whether YouTube's end screen (the last 5 to 20 s) is used is covered in `youtube_full_video.md`.

### Recommended section order for the script

From the above (an inference combining YouTube's guidance and the team's examples, not a sourced rule):

1. **Hook / hero** (5 to 10 s): the finished dish, the title, and later one line of promise. Shows the payoff first, per YouTube's "sneak peek" advice.
2. **Optional: ingredients at a glance** (0 or 5 to 10 s): only if the team chooses it.
3. **Preheat** (5 to 10 s): only when an appliance with a display is used.
4. **Steps in cooking order**: one script row per shot, one step caption per recipe step.
5. **The wait**: timer set, then its end; or a caption with the time.
6. **Doneness check** (5 to 10 s): thermometer, colour, texture.
7. **Empty beat** (about 1 s).
8. **Reveal and tasting** (15 to 25 s): plate, garnish, bite.
9. **Ending / call to action** (5 to 7 s): end card over the last plate shot.

## Q2. Pacing for a 2 to 3 minute cooking video

| Point | Source | Trust |
| --- | --- | --- |
| Durations: 2:00, 2:06, 2:19, 2:27, 2:49. | Team examples | First-hand practitioner, measured |
| Detected cuts and the resulting upper bound on average shot length: Meatballs 22 cuts (5.5 s), Drumsticks 24 (5.9 s), Shrimp Fried Rice 21 (6.4 s), Chicken Florentine 34 (4.8 s), Glazed Carrots 18 (6.3 s). Shots range from under 2 s (jump cuts in the plate section) to about 29 s (a long stretch in Glazed Carrots between 51.7 and 80.7 s that the detector saw as one shot, likely the oven sequence). | Team examples | First-hand practitioner, measured |
| Typical section lengths: hero 5 to 9 s, ending 15 to 28 s, so the steps take about 75 to 80% of the video. | Team examples (3 of 5 inspected) | First-hand practitioner, measured |
| A food demo video typically has "15 - 50 different shots" for variety. | [VCE FST-429NP](https://pubs.ext.vt.edu/FST/fst-429/fst-429.html) | First-hand practitioner |
| Reel pacing for comparison: about 3 s per shot, one caption every 3.5 s. | `references/editing-rules.md` | First-hand practitioner |
| Tasty-style producers speed up parts with time-lapse and decide in advance which parts to speed up. | [Ted's Cameras guide](https://www.teds.com.au/blogs/product-guides/how-to-film-tasty-style-cooking-videos), [UT 4-H tips](https://4h.tennessee.edu/wp-content/uploads/sites/47/2020/04/Tips-for-Creating-Video.pdf) | Secondary. Note: the team's rule is real speed only, and the examples show no speed-ramping on the sheets |
| Any YouTube guidance on ideal length for a recipe video. | YT Help 16559650 does not address length | Unconfirmed |

**Working budget for the script** (derived from the measurements, an estimate): for a 2:30 video with 8 recipe steps, hero about 8 s, preheat about 8 s, steps about 95 s (about 12 s per recipe step, usually 2 or 3 shots of 4 to 6 s), wait and doneness about 15 s, empty beat 1 s, ending about 20 s, end card about 5 s. Scale the step budget, not the hero and ending, when the recipe has more or fewer steps.

**Long waits** (baking, air-frying, resting):

- The examples skip the wait by showing the timer being set and then cutting to its last seconds (Meatballs: 12:00 to 0:02), or by stating the time in the caption ("Cook for another 10-12 minutes, or until ...") over a mid-cook shot such as tossing on the tray (First-hand practitioner, team example).
- The reel adds a clock icon over a wait the picture cannot skip (`editing-rules.md`, First-hand practitioner). The examples' sheets show no clock icon; whether the long video should use one is open.
- A doneness check right after the wait (thermometer, colour) tells the viewer what "done" looks like and fills the gap with useful information instead of dead time (inference from the examples).
- In the script, a wait is one row with its own visual cue ("timer set to 12:00" then "timer at 0:02, basket out") and the time in the on-screen text, so the agent knows to look for those two moments in the footage.

## Q3. Script formats that tie words to pictures

| Format | What it is | Fit for this team | Source and trust |
| --- | --- | --- | --- |
| **Two-column A/V script** | Visuals and audio side by side, line by line. One column holds narration, dialogue, music and effects; the other holds shot size, camera angle and what is seen. Durations can be put per line and totalled. Used for commercials, documentaries, corporate and explainer videos. Which side is "video" varies between sources: StudioBinder's template puts audio left; US broadcast-journalism handouts (for example the University of Kansas TV format sheet) put video left. | Good base: a non-developer reads it top to bottom; every line of words has its picture next to it. | [StudioBinder](https://www.studiobinder.com/blog/av-script-template) (Secondary, software vendor); [Celtx](https://blog.celtx.com/essential-av-script-template-for-better-video-scripts/) (Secondary, vendor); KU handout (dguth-journalism.ku.edu/TVformat.pdf) timed out on fetch, its layout is quoted only from a search summary: Unconfirmed |
| **Shot list** | One row per planned shot: camera position, what is in frame, and (in the food-demo version) the narration for it, with a Done tick. The guide says the narrative can be written first and the shot list derived from it, or the reverse. | Very close to what the agent needs to pick clips. The "Done" column maps naturally to "clip chosen". | [VCE FST-429NP](https://pubs.ext.vt.edu/FST/fst-429/fst-429.html), First-hand practitioner |
| **Storyboard** | A drawing or still per shot. | Not needed: the footage already exists, so a frame from the chosen clip is a better storyboard than a drawing. Could be produced after clip selection as a check sheet (the short-video skill already makes contact sheets). | No primary source checked; general production knowledge: Unconfirmed |
| **Screenplay / scene-by-scene script** | Scene headings, action lines and dialogue in prose. | Poor fit: hard to time and hard to map to clips; meant for dialogue-driven drama. | BBC sample screenplay format ([Indiana University copy](https://jk.media.indiana.edu/samples/BBC_screenplaytv.pdf)), Secondary |
| **Paper edit** | A text cut of existing footage: each line cites a source clip and timecode, with notes for b-roll and music. | The right model for the second half of the work (Q5). | [Reduct](https://reduct.video/blog/paper-edits-for-documentary-filmmakers), [Rev](https://rev.com/blog/how-to-edit-videos-using-transcription), Secondary (vendors) |

**Recommendation** (inference): one table, one row per shot (not per recipe step), grouping rows by section and recipe step. That is a two-column A/V script with its "video" column split into fields the agent can match against footage, plus the shot list's tick column turned into the chosen clip. Fields:

| Field | Why | Filled when |
| --- | --- | --- |
| # | Stable row id for comments ("change row 7") | Script |
| Section | Hook, Preheat, Step, Wait, Doneness, Empty beat, Reveal, End card | Script |
| Recipe step | Ties the row to the recipe's step number, so nothing is skipped | Script |
| What we see (visual cue) | Subject + action + start/end state ("meat and crumbs combined by hand until even") | Script |
| Camera | Top or side (the team's two folders) | Script |
| Seconds | Target length; the table totals to the target video length | Script |
| Narration (voice-over draft) | Words to be spoken later. Can stay empty now; when filled, words / seconds must fit the rate in Q4 | Script (optional now) |
| On-screen text | Step caption or ingredient label, exact wording | Script |
| Sound | Natural sound (sizzle), music, silence | Script (placeholder until music is in scope) |
| Source clip | File and in/out times | After clip selection, by the agent |

## Q4. Writing narration that can later be read as a voice-over

| Point | Source | Trust |
| --- | --- | --- |
| British radio works at about 3 words per second (180 wpm); TV can be a little slower. The rule doubles as a timing tool (20 s = 60 words) and is "the basis of all writing to pictures in television". | Boyd, *Broadcast Journalism* 6th ed., ch. 17 ([O'Reilly](https://www.oreilly.com/library/view/broadcast-journalism-6th/9780240810249/xhtml/ch17.xhtml)), via search summary; full text not read | Secondary |
| Other ranges quoted: 150 to 160 wpm (2.5 to 2.7 words/s); 140 to 220 wpm. | Study guides in the same search | Secondary (low) |
| The team's story: 55 to 65 words for about 27 s (about 2.2 words/s); voice speed-up capped at 10%. | `editing-rules.md`, `SKILL.md` | First-hand practitioner |
| Earlier team baseline: 60 s ≈ 150 words (2.5 words/s). | `youtube_full_video.md`, Q6 | First-hand practitioner (prior report) |
| Keep sentences short (20 words or fewer) so the reader can breathe. | Broadcast-writing sources in the same search | Secondary |
| Write to the pictures: words add what the pictures do not show and do not repeat what they show; a good TV script should make sense heard with eyes closed. | Television-news writing texts ([O'Reilly, Television News ch. 7](https://www.oreilly.com/library/view/television-news-4th/9780240516158/xhtml/13_Chapter_07.xhtml)), via search summary | Secondary |
| Record narration separately in one pass after filming, then align it to the shots. | [VCE FST-429NP](https://pubs.ext.vt.edu/FST/fst-429/fst-429.html) | First-hand practitioner |
| Chef John (Food Wishes) records his narration after the video is cut. | [Wikipedia](https://en.wikipedia.org/wiki/John_Mitzewich) | Secondary |
| TTS: expand abbreviations and units into spoken words; "100%" to "one hundred percent"; smaller models (Flash v2.5) may misread numbers; `<break>` tags up to 3 s but not on v3/v4, and too many cause instability. | [ElevenLabs normalization](https://elevenlabs.io/docs/best-practices/prompting/normalization) | Primary |
| How TTS voices read "°F", "°C" and ranges like "4-5". | Not covered on the ElevenLabs page | Unconfirmed: test with the team's voice |

**Guidance for the script** (inference from the sources above, plus team rules):

- **Rate.** Budget 2.5 words per second of spoken time; never above 3. Leave some rows with no narration (sizzle, the bite) so the whole video does not run wall to wall.
- **Sentences.** One instruction per sentence, under about 15 words; verb first ("Mix until no dry crumbs remain").
- **Amounts.** Say the amount when the ingredient goes in, but do not read the full ingredient list aloud; the recipe card on the website carries it. On screen, labels carry names only (team rule).
- **Temperatures and times.** Spoken: the recipe's unit only, written out ("four hundred degrees Fahrenheit", "twelve minutes"). On screen: both units, recipe's unit first ("400°F (200°C)"). Ranges spoken as "four to five minutes".
- **Words to pictures.** Do not narrate what is obvious ("here I am cracking an egg"); add the why or the cue ("until it smells nutty", "you want no pink in the middle").
- **Tone.** The team's tone: a friendly home cook talking to a friend, short, warm, a little playful (`editing-rules.md`, Wording). Same in long-form.

## Q5. Scripting to footage that already exists

| Point | Source | Trust |
| --- | --- | --- |
| A paper edit is built from logged footage: each selected moment cites its source clip and timecode, with notes for b-roll, graphics or music; it is reviewed and approved in text before editing starts, when changes are cheap. | [Reduct](https://reduct.video/blog/paper-edits-for-documentary-filmmakers), [Rev](https://rev.com/blog/how-to-edit-videos-using-transcription) | Secondary (vendors) |
| Logging options: log everything with timecode, description and comment, or discard weak takes first and log only usable clips. | Search summary of StaffMeUp, Rev | Secondary |
| Directing the Documentary (Rabiger) has a chapter "From Transcript to Film Script". | [O'Reilly listing](https://www.oreilly.com/library/view/directing-the-documentary/9780240810898/xhtml/Ch031.xhtml) | Secondary; page returned 403, content Unconfirmed |
| Write to the pictures, not pictures to a script: choose pictures first, then words. | Television-news texts, via search summary | Secondary |
| The narrative can be written first and the shot list derived, or the reverse. | [VCE FST-429NP](https://pubs.ext.vt.edu/FST/fst-429/fst-429.html) | First-hand practitioner |
| The short-video skill already writes the script from the recipe, gets it approved, and only then looks at the footage ("Do not touch the footage before the script is approved"). It then logs every clip (subject, camera, dead footage, key moments) and records unused clips with reasons. | `skills/cirg-create-short-videos/SKILL.md`, Steps 3 and 5 | First-hand practitioner |

**What changes when filming comes first** (inference):

- **The recipe sets the storyline; the footage sets the shots.** Steps, amounts, temperatures and times come only from the recipe (team rule). But the visual cue in each row must describe something that was filmed. A script written blind can ask for a shot that does not exist (a side view of a pour filmed only from the top).
- **Two ways to keep the short-video order** (script approved before footage is touched):
  - (a) The agent writes the script from the recipe with visual cues phrased as needs ("the mixture after mixing, even texture"), then marks rows it cannot fill during clip selection and comes back to the editor with only those rows.
  - (b) The agent does a quick footage log first (the existing `frames` contact sheets), then writes a script whose visual cues already match real moments; the editor approves one document that is both script and paper edit.
- **Coverage gaps become script changes, not reshoots.** If a step was not filmed, the row is cut, merged, or covered by a caption on a neighbouring shot.
- **Duration is set by the footage, not by speech.** At real speed only, an action takes as long as it took. The seconds column should be checked against the clip before narration is finalised; narration is then trimmed to fit, as news writing does with its 3-words-per-second rule.

## Draft script template (proposal)

The template is one table with one row per shot. The editor approves the columns from **Section** to **Sound**. The agent fills **Source clip** afterwards, when it picks the footage. The header records the recipe, the target length and the total of the Seconds column.

### Illustration only: Air Fryer Meatballs

**This is an illustration of the format, not a script to use.** The steps and on-screen numbers follow what the team's published Air Fryer Meatballs example shows on screen (400°F (200°C), 16 meatballs, a 12-minute timer, 165°F (74°C)). Amounts, ingredients and narration are invented for the example and must come from the final recipe in real use. Narration is left as a draft because voice-over is out of scope for now. Source clip names are placeholders.

Recipe: Air Fryer Meatballs. Target length: about 1:50. Total of Seconds column: 109 s. Narration: about 120 words, about 48 s of speech at 2.5 words/s, spread over 16 of the 25 rows. The published example runs 2:06; a real script would give its longer shots (mixing, shaping, the plate) more seconds.

| # | Section | Recipe step | What we see (visual cue) | Camera | Sec | Narration (draft, for voice-over later) | On-screen text | Sound | Source clip (agent fills after selection) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Hook | - | Plated meatballs with dipping sauce, slow close shot | Side | 3 | Crispy outside, juicy inside, and no frying pan. | Air Fryer Meatballs | Music in | side/C0012.MP4 00:04-00:07 |
| 2 | Hook | - | Fork lifts one meatball out of the sauce | Side | 3 | (none) | - | Music | side/C0013.MP4 00:10-00:13 |
| 3 | Hook | - | Wide shot of the bowl | Side | 3 | These air fryer meatballs take about twenty minutes. | - | Music | side/C0012.MP4 00:20-00:23 |
| 4 | Preheat | 1 | Finger presses the display, temperature set | Side | 5 | Preheat the air fryer to four hundred degrees Fahrenheit. | Preheat the air fryer to 400°F (200°C) | Natural beeps low | side/C0001.MP4 |
| 5 | Preheat | 1 | Time set on the display | Side | 4 | (none) | (caption continues) | Music | side/C0001.MP4 |
| 6 | Step | 2 | Egg and milk go into the glass bowl | Top | 5 | Start with the binder: egg, milk and breadcrumbs. | Egg / Milk / Breadcrumbs (labels) | Music | top/C0003.MP4 |
| 7 | Step | 2 | Seasoning sprinkled in | Top | 4 | Then the garlic, salt and pepper. | Garlic powder / Salt / Pepper (labels) | Music | top/C0003.MP4 |
| 8 | Step | 2 | Spoon stirs until the crumbs soak up the liquid | Top | 5 | Let the crumbs soak for a minute. That keeps them tender. | Mix and let the crumbs soak | Music | top/C0004.MP4 |
| 9 | Step | 3 | Ground beef added to the bowl | Top | 4 | Add the beef... | Ground beef (label) | Music | top/C0005.MP4 |
| 10 | Step | 3 | Hands mix until just combined | Top | 6 | ...and mix with your hands just until combined. Don't overwork it. | Mix until just combined | Natural squish low | top/C0006.MP4 |
| 11 | Step | 4 | Hands roll a ball, close | Top | 6 | Roll into sixteen even balls. | Shape into 16 evenly sized meatballs | Music | top/C0007.MP4 |
| 12 | Step | 4 | Several finished balls in the bowl | Top | 4 | (none) | (caption continues) | Music | top/C0007.MP4 |
| 13 | Step | 5 | Meatballs placed in the basket in one layer | Top | 6 | Place them in a single layer, with a little space between. | Arrange in a single layer in the basket | Music | top/C0008.MP4 |
| 14 | Step | 5 | Basket slides into the air fryer | Side | 4 | (none) | - | Natural click | side/C0009.MP4 |
| 15 | Empty beat | - | Empty board where the bowl stood | Top | 1 | (none) | - | Music | top/C0008.MP4 end |
| 16 | Wait | 6 | Timer set to 12:00 | Side | 4 | Cook for twelve minutes... | Air fry for 12 minutes | Beeps | side/C0010.MP4 |
| 17 | Wait | 6 | Timer at its last seconds | Side | 3 | (none) | (clock icon if the team keeps it) | Music | side/C0010.MP4 near end |
| 18 | Doneness | 7 | Thermometer in a meatball, basket open | Side | 8 | ...until browned, and one hundred sixty-five degrees inside. | Cook until browned and the inside reaches 165°F (74°C) | Music | side/C0011.MP4 |
| 19 | Empty beat | - | Empty counter after the basket is lifted | Side | 1 | (none) | - | Music | side/C0011.MP4 end |
| 20 | Reveal | 8 | Close, slow move over the plated meatballs | Side | 5 | Serve them with marinara for dipping. | - | Music | side/C0012.MP4 |
| 21 | Reveal | 8 | Parsley sprinkled on top | Side | 4 | A little parsley on top... | Garnish with parsley | Music | side/C0014.MP4 |
| 22 | Reveal | - | Wide plate with sauce | Side | 4 | (none) | - | Music | side/C0013.MP4 |
| 23 | Reveal (taste) | - | Fork cuts one open, shows the inside, dips it | Side | 7 | Look at that inside. Juicy, every time. | - | Music swell | side/C0013.MP4 |
| 24 | Reveal | - | Overhead of the whole bowl | Top | 4 | (none) | - | Music | top/C0015.MP4 |
| 25 | End card | - | Last plate shot, held | Side | 6 | For more recipes, visit cookitrealgood.com. | Follow us for more recipes and visit cookitrealgood.com | Music out | side/C0012.MP4 |

How the agent uses it: each "What we see" cell names a subject, an action and a camera. During clip selection the agent searches the footage log for that subject on that camera, picks the best take, checks the shot length against Sec, and writes the clip and its in/out into the last column. A row with no matching footage is reported back to the editor with options (cut, merge, other camera).

## Open decisions for the team

1. **Script before or after looking at the footage?** (a) Script from the recipe first, footage after approval, as the short-video skill does; gaps come back as a second, smaller approval. (b) Footage log first, then one script that already names real shots. (c) Script from the recipe, but the agent may revise visual cues silently when the footage differs, as long as the steps and words stay the same.
2. **Granularity of a row.** (a) One row per shot (as in the template). (b) One row per recipe step, with shots listed inside it. (c) Per step for the editor's view, per shot in a second table the agent keeps.
3. **Ingredients section.** (a) None, as in the published examples; ingredients appear as they go in. (b) A 5 to 10 s ingredient line-up after the hook. (c) An on-screen ingredient list without its own footage.
4. **Narration column now or later?** (a) Leave it empty until voice-over is in scope. (b) Draft it now so the editor approves the words once. (c) Draft it now but mark it "not approved" until voice-over work starts.
5. **Spoken units.** (a) The recipe's unit only (the story rule). (b) Both units spoken. (c) Spoken unit depends on the target audience of the YouTube channel.
6. **Target length.** (a) Fixed band of 2 to 3 minutes, like the examples. (b) Derived from the recipe: a fixed hero and ending plus about 10 to 12 s per recipe step. (c) As long as the footage needs, with no target.
7. **Waits.** (a) Timer set then its last seconds, as in the Meatballs example. (b) Caption with the time over a mid-cook shot, as in Glazed Carrots. (c) Either, plus the reel's clock icon.
8. **Hook wording.** (a) Title only over the hero, as in the examples. (b) Title plus a one-line promise, as on the reel. (c) A question hook ("Want meatballs without the mess?") once there is a voice-over.
9. **Where the script lives.** (a) A Markdown table in the project folder, shown in chat for approval. (b) A field in the cut plan that the engine also reads. (c) Both, with the Markdown generated from the plan.
