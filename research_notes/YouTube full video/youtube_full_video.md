# YouTube full-length horizontal video: research notes

Accessed: 2026-12-17. Scope: a new output, a 16:9 long-form YouTube video (about 5 to 15 minutes) of one recipe, made from the same raw footage (1920x1080, about 59.94 fps, `side/` and `top/`) as the reel and story. Uploading (later, through Buffer) is out of scope, except for the metadata the video step has to hand over. TTS vendor choice is already covered in `reports/Voice over generator ranking.md` and `research_notes/Voice over generator ranking/`. This file adds only what changes for long-form.

> **Update 2026-12-17, after the editor's examples and scope.** The team's full videos run **2 to 3 minutes**, not 5 to 15 (`example_videos.md`), and version one is picture only: raw footage + final recipe → script → pick clips → steady and colour grade each clip → join. Music, voice-over, text, logo and thumbnail come later, one at a time. So, for version one:
> - **Applies now:** Q1 (16:9, 59.94 fps as recorded, 48 kHz, H.264 settings), Q5 (ffmpeg joining and render time, now about 2 to 3 minutes of video, so roughly 4 to 12 minutes of rendering by the estimate below), and Q7 (what in the engine assumes vertical and short).
> - **Applies later:** Q2 chapters and thumbnail, Q3 AI disclosure and music licence, Q4 loudness, Q6 voice-over. Keep them for those steps.
> - **No longer a concern:** the 15-minute upload limit for unverified accounts, and voice-over requests too long for one ElevenLabs call (a 2 to 3 minute script is about 300 to 450 words).
> - The script research is in `script_writing.md`.

Sources are YouTube Help (support.google.com/youtube), the YouTube Data API reference (developers.google.com/youtube), ffmpeg.org docs, the bundled ffmpeg binary's own `-h` output, elevenlabs.io/docs, docs.fish.audio, and this repo's code. Where none of these settles a point, the note says "Unconfirmed" and lists what was checked.

## Key findings

1. **A 16:9 upload is never a Short.** Shorts are videos "with a square or vertical aspect ratio up to three minutes in length", and YouTube advises a 16:9 ratio for long-form ([YT Help 15424877](https://support.google.com/youtube/answer/15424877?hl=en)). Nothing in the length or ratio of the new output blurs the boundary.
2. **YouTube wants the frame rate the footage was recorded at.** Its upload guide says to encode and upload at the recorded frame rate. It recommends MP4 with the moov atom at the front and no edit lists, H.264 High profile, a closed GOP of half the frame rate, 4:2:0, BT.709, and AAC-LC (or Opus) at **48 kHz**. Recommended SDR 1080p bitrates are 8 Mbps at 24 to 30 fps and 12 Mbps at 48 to 60 fps ([YT Help 1722171](https://support.google.com/youtube/answer/1722171)). Today's engine hard-codes 30 fps (`src/video/plan.mjs:43`) and 44.1 kHz audio (`src/video/render.mjs:171`), and sets no GOP or colour tags.
3. **Chapters live in the description, not the file.** The first timestamp must be `00:00`, there must be at least three timestamps in ascending order, and each chapter must be at least 10 s long ([YT Help 9884579](https://support.google.com/youtube/answer/9884579)). Every recipe step can become a chapter, so the video step can work the list out from its own timeline. Whether YouTube reads chapter atoms embedded in the MP4 is Unconfirmed (see Q2).
4. **The upload needs a separate 16:9 thumbnail.** YouTube recommends 3840x2160, at least 640 px wide, JPG or PNG, up to 50 MB in Studio ([YT Help 72431](https://support.google.com/youtube/answer/72431)) and 50 MiB through the API ([thumbnails.set](https://developers.google.com/youtube/v3/docs/thumbnails/set)). Custom thumbnails need a verified account. The image skill has no 16:9 role today: its roles are 1080x1920, 1080x1080, 1024x683 (3:2) and others (`GLOSSARY.md:19`, `src/images/roles.mjs:43`).
5. **Uploaded captions are the native YouTube route.** The recommended formats are SRT (plain UTF-8, no styling), SBV, WebVTT (positioning plus bold, italic and underline) and TTML ([YT Help 2734698](https://support.google.com/youtube/answer/2734698)). Caption files uploaded through the API must carry their own timing, because auto-sync is no longer supported ([captions.insert](https://developers.google.com/youtube/v3/docs/captions/insert)). YouTube Help does not discuss burned-in captions. Today's `subtitles.srt` repeats every word-highlight frame and includes the labels (`src/commands/video.mjs:44`), so it is not usable as an upload track as it stands.
6. **End screens fit in the last 5 to 20 s of a video at least 25 s long.** A 16:9 video can have up to four elements. Up to five cards can go on a video, and neither feature works on made-for-kids videos ([YT Help 6388789](https://support.google.com/youtube/answer/6388789), [YT Help 6140493](https://support.google.com/youtube/answer/6140493)). The current end card (COOKITREALGOOD.COM, zoom-out) sits in that same window.
7. **A generic synthetic narrator is not on YouTube's must-disclose list.** Disclosure is required for *realistic* altered or synthetic content, such as making a real person appear to say something they did not. "Cloning one's own voice to create voice overs or dubs" and AI-assisted scripts and captions are listed as not needing disclosure ([YT Help 14328491](https://support.google.com/youtube/answer/14328491)). A stock TTS voice is not named on either list, so that case is Unconfirmed. The API flag is `status.containsSyntheticMedia` ([videos resource](https://developers.google.com/youtube/v3/docs/videos)).
8. **Reused footage is not addressed for one creator's own content.** The reused-content policy targets "content that's already on YouTube or another online source" posted without significant original commentary or modification. The inauthentic-content policy (renamed from repetitious content on 2025-07-15) targets templated or mass-produced videos. Neither says anything about a creator re-cutting their own footage into a long version ([YT Help 1311392](https://support.google.com/youtube/answer/1311392)).
9. **YouTube does not call third-party "royalty-free" music copyright-safe.** It says that of its own Audio Library only. It is not responsible for problems with royalty-free music from outside libraries, and Content ID matches against production-music libraries go to manual review before a claim is made ([YT Help 3376882](https://support.google.com/youtube/answer/3376882), [YT Help 2605065](https://support.google.com/youtube/answer/2605065)). The repo does not record where the 28 bundled tracks are licensed from or whether the licence covers YouTube long-form (`skills/cirg-create-short-videos/assets/music/README.md:3`).
10. **YouTube publishes no loudness target.** The "-14 LUFS" figure seen everywhere comes from users, not from YouTube (Unconfirmed, see Q4). The engine already levels voice to -16 LUFS and music under voice to -28 LUFS, using single-pass `loudnorm` (`src/video/plan.mjs:14-17`, `src/video/render.mjs:223,229`).
11. **The bundled ffmpeg can do the job.** On Windows it is gyan.dev 6.1.1 "essentials" (ffmpeg-static 5.3.0, release tag b6.1.1). It has libx264, libx265, NVENC, AMF, QSV, MediaFoundation H.264, AAC, Opus, `loudnorm`, `ebur128`, vidstab, libass `subtitles`, `xfade` and `acrossfade`, and ffmetadata chapters (local `-encoders`/`-filters`). It has no SVT-AV1 and no libfdk_aac. The macOS bundle lacks vidstab and libass, so Macs use Homebrew `ffmpeg-full` (ADR 0028). Encoding time is the real constraint. On this machine (12 threads), libx264 `medium` at CRF 18 took about 2 s per 1 s of a worst-case 1080p30 synthetic noise source, and about 3.8 s per 1 s at 1080p60. The engine encodes every frame at least twice.
12. **Script length matters for ElevenLabs.** Per-request character limits are 10,000 for `eleven_multilingual_v2` (the repo default, `src/video/voice.mjs:11`), 5,000 for `eleven_v3`, 40,000 for `eleven_flash_v2_5` and 100,000 for `eleven_v4` ([ElevenLabs models](https://elevenlabs.io/docs/overview/models)). A 2,000-word script (about 12,000 characters) does not fit in one multilingual_v2 request. Splitting a script into several requests while keeping the voice consistent is called request stitching. It works through `previous_request_ids` (at most 3, no older than 2 h) and is not available on `eleven_v3` ([request stitching](https://elevenlabs.io/docs/developers/guides/cookbooks/text-to-speech/request-stitching)). Fish Audio sets no request limit and splits long text itself, returning `chunk_seq` and `chunk_audio_offset_sec`. `voice.mjs` already handles those ([Fish stream with timestamps](https://docs.fish.audio/api-reference/endpoint/openapi-v1/text-to-speech-stream-with-timestamps)). The voice-over for one video costs about $0.24 to $0.96 on ElevenLabs and about $0.09 to $0.18 on Fish S3 Pro.
13. **The engine is built around one vertical, short format.** `OUT = {1080, 1920, 30}` is a single module-wide constant, and the caption, logo, rim-label, clock, steadying and shake checks are all measured in 1080x1920 pixels. The output list is the fixed pair reel/story, and each caption is its own ffmpeg PNG input. A long voice-over with word-by-word subtitles would mean well over a thousand overlay inputs. Music loops with a hard seam (`-stream_loop -1`) under videos longer than the 2 to 4.5 min tracks. The full list is in Q7.

---

## Q1. YouTube long-form technical specs

All from [YT Help: Recommended upload encoding settings, 1722171](https://support.google.com/youtube/answer/1722171), unless noted otherwise.

| Item | YouTube's recommendation | Current engine (for comparison) |
| --- | --- | --- |
| Container | MP4, no edit lists, moov atom at the front ("Fast Start"). The page warns the video may not process correctly without "No Edit Lists". | MP4 with `-movflags +faststart` (`render.mjs:344`). Edit lists are not controlled. The bundled mp4 muxer has `-use_editlist` (default auto), per local `ffmpeg -h muxer=mp4`. |
| Video codec | H.264, High profile, progressive, 2 consecutive B-frames, CABAC, variable bitrate, 4:2:0, closed GOP of half the frame rate | libx264 `-preset medium -crf 18 -pix_fmt yuv420p` (`render.mjs:94,342`). Profile, B-frames and GOP are x264 defaults. CRF is a form of VBR. |
| Frame rate | "Encode and upload at the frame rate you recorded". Lists 24, 25, 30, 48, 50 and 60 as common and says other rates are fine. 59.94 is not named. | Always 30 (`plan.mjs:43`, `render.mjs:88`) |
| Resolution / bitrate (SDR) | 1080p: 8 Mbps at 24 to 30 fps, 12 Mbps at 48 to 60 fps. 2160p: 35 to 45 Mbps and 53 to 68 Mbps. | 1080x1920 at CRF 18 (no bitrate target) |
| Colour | BT.709 primaries, transfer and matrix | Not tagged |
| Audio | AAC-LC, Opus or Eclipsa Audio. Stereo (or stereo plus 5.1). **48 kHz**. | AAC 192 kbps at **44.1 kHz** (`render.mjs:171,253`) |
| Aspect ratio | 16:9 is standard on a computer. Vertical and square adapt in the player. | 9:16 |

**What 59.94 fps footage means here.** The sources do not say this; it is worked out from how ffmpeg's `fps` filter behaves. A 59.94 source converted to exactly 30 fps (`fps=30` in `render.mjs:88`) does not halve cleanly. 30/29.97 means one extra (duplicated) frame about every 1,000 output frames, roughly every 33 s. In a 100 s reel that is barely noticeable. In a 10-minute video it happens about 18 times. Exact halving (30000/1001) or keeping 60000/1001 avoids it. YouTube's "the frame rate you recorded" points at 59.94. Unconfirmed whether YouTube treats 29.97 and 30 differently on playback. Checked: 1722171 does not mention NTSC rates.

**Shorts versus long-form boundary.** "You can now create YouTube Shorts up to three minutes in length." Since 2024-10-15, uploads "with a square or vertical aspect ratio up to three minutes in length will be categorized as Shorts". To keep a video from becoming a Short, use "a wider aspect ratio such as 16:9 for long-form videos" ([YT Help 15424877](https://support.google.com/youtube/answer/15424877?hl=en)). The same page says a Short over one minute with an active Content ID claim is blocked. That affects the reel (up to 100 s) if it is ever posted as a Short, but not the 16:9 video.

**Length limits.** Unverified accounts can upload up to 15 minutes. "Verified accounts can upload videos longer than 15 minutes". The maximum is 256 GB or 12 hours, whichever is less ([YT Help 71673](https://support.google.com/youtube/answer/71673)). A target of "5 to 15 minutes" sits exactly on the verification line.

## Q2. Files and text the video step could produce

### Chapters
From [YT Help 9884579](https://support.google.com/youtube/answer/9884579):
- Added as timestamps with titles in the description. "Make sure that the first timestamp you list starts with 00:00."
- "Your video should have at least three timestamps listed in ascending order."
- "The minimum length for video chapters is 10 seconds."
- Manual chapters override automatic chapters.
- The page gives no exact format beyond the `00:00` example (no rule on `0:00` versus `00:00`, or on hours). Unconfirmed: the `MM:SS` / `H:MM:SS` form for videos over 1 h, which does not apply here.

**Embedded chapters.** ffmpeg can write chapters into MP4 from an ffmetadata file: a `;FFMETADATA1` header, then `[CHAPTER]` blocks with `TIMEBASE=num/den`, `START=`, `END=`, `title=` ([ffmpeg-formats, Metadata](https://ffmpeg.org/ffmpeg-formats.html)). The mp4 muxer "normally" writes both Nero chapters and a QuickTime chapter track (`disable_chpl` option, same page). Whether YouTube reads them is Unconfirmed. Checked: 9884579 only describes description timestamps, and the Data API `videos` resource has no chapters property.

### Custom thumbnail
From [YT Help 72431](https://support.google.com/youtube/answer/72431):
- Recommended 3840x2160 for videos (2160x3840 for Shorts), "as large as possible". Minimum width 640 px. 16:9 recommended.
- JPG or PNG. Up to 50 MB on desktop and mobile.
- Custom thumbnails need a verified account. There is a daily per-channel limit, and strikes reduce it.
- Thumbnails must follow the Community Guidelines.
- API: `thumbnails.set` accepts `image/jpeg` and `image/png`, at most "50 MiB (2 MiB for `Movies` category videos)" ([thumbnails.set](https://developers.google.com/youtube/v3/docs/thumbnails/set)). The limits Buffer applies are out of scope and Unconfirmed.

### Captions and subtitles
From [YT Help 2734698](https://support.google.com/youtube/answer/2734698):
- Basic: SubRip `.srt` (basic only, no style markup, "must be in plain UTF-8"), SubViewer `.sbv`/`.sub`, MPsub, LRC, Videotron Lambda.
- Advanced: SAMI and RealText (no positioning), **WebVTT** (positioning, with only bold, italic and underline as styling), TTML/DFXP (partial: styling and positioning).
- Broadcast: SCC (preferred for broadcast), EBU-STL and others.
- For newcomers it suggests SRT or SBV.
- API `captions.insert`: up to 20 MiB. Requires `snippet.videoId`, `snippet.language` and `snippet.name` (150 bytes or less). Auto-sync is deprecated: "uploaded caption files must include timing information" ([captions.insert](https://developers.google.com/youtube/v3/docs/captions/insert)).
- **Burned-in versus uploaded.** Not addressed in YouTube Help (searched support.google.com/youtube for "burned-in"). The only Google page found is Movies & TV Partner Help, which applies to film and TV delivery, not channel uploads. What *is* documented is that viewers can switch uploaded captions on and off and see a transcript ([YT Help 100078](https://support.google.com/youtube/answer/100078)).
- Repo fact: `toSrt` writes every caption that has text, including step captions, labels, and one cue per highlighted word of every subtitle group (`src/commands/video.mjs:44,53`). For a 3-word group that means three cues with the same text, back to back.

### End screens and cards
- End screens: the video must be at least 25 s long. They can go in "the last 5–20 seconds". Up to four elements for 16:9 ("Other aspect ratios may have a lower limit"). Not available on made-for-kids videos or 360 video, in YouTube Music, or on mobile web ([YT Help 6388789](https://support.google.com/youtube/answer/6388789)).
- Cards: up to 5 per video. Types are video, playlist, channel and link (link cards need the YouTube Partner Program). You set each card's start time. Not available on made-for-kids videos. Not shown on Content ID-claimed videos when the owner runs a campaign ([YT Help 6140493](https://support.google.com/youtube/answer/6140493)).
- Neither page says end screens need a blank background. Unconfirmed: whether the burned-in end card should be kept clear of end-screen element positions. Checked: 6388789.

### Title, description, tags (Data API limits)
From the [videos resource](https://developers.google.com/youtube/v3/docs/videos):
- `snippet.title`: at most 100 characters, any UTF-8 except `<` and `>`.
- `snippet.description`: at most 5,000 characters, no `<` or `>`. This is where the chapter list goes.
- `snippet.tags`: 500 characters in total, "checked before filtering". The separators count, and a tag containing spaces counts as if quoted (+2). Tags over 100 characters, single-character tags and duplicates are dropped silently.
- Other fields the video step might hand over: `snippet.categoryId`, `snippet.defaultLanguage`, `snippet.defaultAudioLanguage`, `status.selfDeclaredMadeForKids` (made-for-kids turns off end screens and cards), and `status.containsSyntheticMedia`.
- Which of these Buffer exposes is out of scope and Unconfirmed.

## Q3. Policies that affect design

### Altered or synthetic content
From [YT Help 14328491](https://support.google.com/youtube/answer/14328491) ("Disclosing use of GenAI content"):
- "We require creators to disclose AI-generated or altered content that seems realistic."
- Must disclose, for example: making a real person appear to say or do something they did not, AI-generated extra footage of a real place, and **"AI generated music"**.
- No need to disclose: AI help with an outline or script, caption creation, beauty or effect filters, "Cloning one's own voice to create voice overs or dubs", and voice or audio repair.
- Undisclosed content can get a label applied by YouTube, removal, or suspension from YPP. Disclosure on its own does not limit reach or monetization.
- **A stock TTS narrator** (not anyone's real voice, saying recipe steps) is not named on either list. Whether it counts as "realistic" synthetic content is Unconfirmed. Checked: every bullet on 14328491 that mentions "voice" or "audio". All three are on the "no need" list.
- API field: `status.containsSyntheticMedia` (boolean). It is written on insert and update and not returned by `videos.list` ([videos resource](https://developers.google.com/youtube/v3/docs/videos)).

### Reused and inauthentic content (monetization)
From [YT Help 1311392](https://support.google.com/youtube/answer/1311392):
- Reused content is material "already on YouTube or another online source" posted without "significant original commentary, substantive modifications, or educational or entertainment value". The policy applies channel-wide, even with permission from the original creator. Allowed examples include "content that primarily features the uploading creator". Not allowed examples include content that only reads aloud text you did not write.
- Inauthentic content (renamed from "repetitious" on 2025-07-15): templated or mass-produced videos with little variation. Identical intros and outros are fine "as long as the bulk of each video differs". Generic-template AI content that suggests mass production is not.
- Re-using the team's own raw footage across a reel, a story and a long video is not addressed. Unconfirmed: whether posting both the reel (as a Short) and the long video from the same footage raises any reused-content flag. Checked: 1311392 and 15424877.

### Music, Content ID, licensed tracks
- "Only music and sound effects from the Audio Library are known to YouTube to be copyright-safe". YouTube is not responsible for "royalty-free" music from other libraries ([YT Help 3376882](https://support.google.com/youtube/answer/3376882)).
- Production-music ("royalty free") libraries can be Content ID references, but their matches "must be routed to manual review before claiming". Content licensed to the uploader non-exclusively cannot itself be a reference ([YT Help 2605065](https://support.google.com/youtube/answer/2605065)).
- When a track is claimed, the valid dispute ground is having "all the necessary rights". A claim is not a copyright strike, and monetization comes back once all claims are released ([YT Help 2797454](https://support.google.com/youtube/answer/2797454)).
- Repo fact: the bundled tracks are "Licensed tracks for reel and story videos" (`skills/cirg-create-short-videos/assets/music/README.md:3`). The licensor and licence terms (YouTube, long-form, monetized use) are not recorded in the repo. Unconfirmed.

## Q4. Audio loudness

- **YouTube publishes no official loudness target.** Checked: searches of support.google.com/youtube, developers.google.com and blog.youtube for loudness normalization and LUFS. The only YouTube-side mention found is a Community forum thread (user-written) that says -14 LUFS and points at "Stats for nerds", where the "Volume / Normalized" readout shows how much YouTube turns a video down. The thread does not count as a primary source. The -14 LUFS figure is **Unconfirmed**.
- **Best primary-ish reference** (labelled; the source text was not reachable): AES TD1008, Recommendations for Loudness of Internet Audio Streaming and On-Demand Distribution. aes.org returned 403. Telos Alliance's summary reports music at -16 LUFS, speech at -18, and "splitting the difference at -17 LUFS" for mixed content ([Telos](https://docs.telosalliance.com/docs/understanding-loudness-for-streaming-audio)). Secondary source.
- **Google's own nearby (not YouTube) numbers:** Google Assistant content guidance is -16 LUFS stereo ([Google for Developers](https://developers.google.com/assistant/tools/audio-loudness)). Display & Video 360 ads normalize to -24 LKFS ([DV360 Help](https://support.google.com/displayvideo/answer/3129957)). Neither applies to YouTube uploads.
- **What it implies** (an inference, not a source fact): if YouTube only turns loud videos *down* (as the forum thread says), a mix around -14 to -16 LUFS integrated plays at about full level without being turned down. A quieter mix plays quieter than other channels. The engine levels the voice to -16 LUFS (`plan.mjs:16`) and the music to -28 under voice (`plan.mjs:15`), then mixes and limits with `alimiter=limit=0.9` (`render.mjs:251`). The final mix is never measured. Over 10 minutes the loudness of the full mix depends on how much of it is voice and how much is music alone.
- **ffmpeg facts.** `loudnorm` "includes both dynamic and linear normalization modes" and supports "single pass … and double pass (files)". In dynamic mode, input is "upsampled to 192 kHz" for true-peak detection, so set `-ar`/`aresample` afterwards ([ffmpeg-filters loudnorm](https://ffmpeg.org/ffmpeg-filters.html#loudnorm)). The bundled build's options are `I` (-70 to -5, default -24), `LRA` (1 to 50, default 7), `TP` (-9 to 0, default -2), `measured_I/LRA/TP/thresh`, `offset`, `linear` (default true, "normalize linearly if possible") and `print_format` none/json/summary (local `ffmpeg -h filter=loudnorm`). Two-pass means: run once with `print_format=json`, then feed the measured values back with `linear=true`. The engine uses single-pass (dynamic) on each layer today (`render.mjs:215,223,229`). `ebur128` is also in the bundled build for measuring the final mix.

## Q5. ffmpeg for a 5 to 15 minute 16:9 render

**Bundled build** (checked locally on Windows): `node_modules/ffmpeg-static` 5.3.0, binary release tag `b6.1.1`, "FFmpeg 64-bit static Windows build from www.gyan.dev, Version: 6.1.1-essentials_build" (`node_modules/ffmpeg-static/ffmpeg.exe.README`). Linux binaries come from johnvansickle.com and macOS from evermeet.cx / osxexperts.net (`node_modules/ffmpeg-static/README.md:51-54`). macOS uses Homebrew `ffmpeg-full` instead (ADR 0028, `src/video/ffmpeg.mjs:13-19`), so the encoder set there may differ (Unconfirmed, not checked on a Mac).

| Need | In the bundled Windows build? |
| --- | --- |
| H.264 | `libx264` yes. Hardware: `h264_nvenc`, `h264_amf`, `h264_qsv`, `h264_mf` (these need the matching GPU or driver at run time) |
| HEVC / VP9 / AV1 | `libx265`, `hevc_nvenc`, `libvpx-vp9`, `libaom-av1`. **No** `libsvtav1` or `librav1e` |
| Audio | `aac` (native; supports 48000), `libopus`, `libmp3lame`, `flac`, `pcm_s16le`. **No** `libfdk_aac` |
| Subtitles | encoders `srt`/`subrip`, `webvtt`, `ass`, `mov_text`. Filters `subtitles` and `ass` (libass) |
| Filters | `loudnorm`, `ebur128`, `dynaudnorm`, `alimiter`, `sidechaincompress`, `acrossfade`, `xfade`, `concat`, `drawtext`, `vidstabdetect`/`vidstabtransform`, `zscale`, `framerate`, `minterpolate` |
| Chapters | ffmetadata input. mp4 muxer writes Nero and QuickTime chapters unless `disable_chpl` |

**Joining many clips.**
- *Concat demuxer* (used today, `render.mjs:290-294`, with `-c copy`): "All files must have the same streams (same codecs, same time base, etc.)". It supports `file`, `inpoint` and `outpoint` directives ([ffmpeg-formats concat](https://ffmpeg.org/ffmpeg-formats.html)). The engine re-encodes every part to identical settings first, so stream copy is safe. That design scales to many parts.
- *Concat filter*: decodes and re-encodes everything in one graph. It is needed for cross-fades (`xfade`/`acrossfade`) but is heavier.
- Audio is built separately as one AAC file over the whole timeline (`render.mjs:185-256`). It does not depend on how the video is joined.

**Encoding time.** The engine encodes each part (libx264 medium CRF 18), then encodes the whole joined video again to burn in the logo, captions and sound (`render.mjs:342`). It also runs vidstab detect passes and a shake check on top. Indicative local measurement (2026-12-17, this Windows machine, 12 logical CPUs, bundled ffmpeg): 20 s of synthetic 1080p `testsrc2` with heavy temporal noise (a worst case for x264) took 39 s at 30 fps and 75 s at 60 fps. That is about 2x and 3.8x real time for each encode pass. Real footage usually encodes faster; that is not measured here. The handoff records about 2 minutes for a 55 s reel on a laptop (`docs/video-handoff.md:95`). Scaled linearly, a 10-minute video would take very roughly 20 to 40 minutes at 30 fps, and more at 60 fps. Faster presets, hardware encoders, or skipping the second full encode change this. None of those options were measured.

**Other limits found in the code, not in ffmpeg.** Each caption is a separate PNG `-i` input with its own `overlay` in one `filter_complex` (`render.mjs:310-340`). Word-by-word subtitles make one caption per spoken word (`voice.mjs:131-150`), so a 1,500-word voice-over would produce about 1,500 inputs and overlays. No source gives ffmpeg's practical limit on inputs or graph size; this is Unconfirmed and should be tested. The bundled libass `subtitles` filter (already a required filter, `ffmpeg.mjs:23`) can draw a whole subtitle file in one filter.

## Q6. Long-form voice-over

**Sizing.** At about 150 spoken words a minute (the prior report's 60 s ≈ 150 words baseline), 1,000 to 2,000 words is about 6.5 to 13 minutes of speech. At about 6 characters per word including spaces and punctuation (an estimate), that is about 6,000 to 12,000 characters.

**ElevenLabs.**
- Per-request character limits ([models](https://elevenlabs.io/docs/overview/models)): `eleven_v4` 100,000; `eleven_flash_v2_5` 40,000; `eleven_flash_v2` 30,000; `eleven_multilingual_v2` 10,000; `eleven_v3` 5,000. `eleven_v4_turbo` is mentioned on the page, but its limit is not in the table (Unconfirmed). The page says "For longer content, consider splitting the input into multiple requests."
- `/with-timestamps` takes `previous_text`, `next_text`, `previous_request_ids` and `next_request_ids` (at most 3 each), `seed`, `apply_text_normalization` (auto/on/off), and `output_format` (includes `mp3_44100_192`, `pcm_48000`, `wav_48000`, `opus_48000_*`). It returns `audio_base64`, `alignment` and `normalized_alignment` (per-character start and end) ([convert-with-timestamps](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps)). The page does not say which models support the endpoint. That gap was also flagged in the prior report.
- Request stitching: "Pass the 3 most recent IDs, with the request closest to the current one last". The IDs come from the `request-id` response header, must be "no older than two hours", and stitching "is not available for the `eleven_v3` model" ([request stitching](https://elevenlabs.io/docs/developers/guides/cookbooks/text-to-speech/request-stitching)).
- Price: $0.08 per 1K characters (v4, v3, Multilingual v2) and $0.04 (v4 Turbo, Flash). Plans: Starter $6 (75,000 v4 characters), Creator $22 (275,000), Pro $99 (1,238,000) ([API pricing](https://elevenlabs.io/pricing/api)). The page does not say whether regenerations are charged.
- Per video (6,000 to 12,000 characters): **about $0.48 to $0.96 on v4 / Multilingual v2, and $0.24 to $0.48 on v4 Turbo / Flash**. Starter's 75,000 characters cover about 6 to 12 long videos a month before retakes. Creator covers about 23 to 45.

**Fish Audio.**
- No maximum text length is documented. `chunk_length` is 100 to 300 (default 300) and `normalize` defaults to true. Models: `s1`, `s2-pro`, `s2.1-pro`, `drama-3`, `s3-pro` (default) and the `*-free` variants. MP3 is at 32 or 44.1 kHz, WAV/PCM up to 44.1 kHz, Opus only at 48 kHz ([TTS endpoint](https://docs.fish.audio/api-reference/endpoint/openapi-v1/text-to-speech)).
- `/v1/tts/stream/with-timestamp`: "long input can be split into several text chunks". Each has a `chunk_seq` and a `chunk_audio_offset_sec`, and "Each newer snapshot supersedes the previous snapshot for the same `chunk_seq`" ([stream with timestamps](https://docs.fish.audio/api-reference/endpoint/openapi-v1/text-to-speech-stream-with-timestamps)).
- S3 Pro costs "$15.00 / M UTF-8 bytes". Chunking is "managed automatically by the service". No rate limits are on that page ([S3 Pro](https://docs.fish.audio/developer-guide/models-pricing/models/s3-pro)). Per video: **about $0.09 to $0.18**.

**Compared with `src/video/voice.mjs` today.**
- One request per output, no splitting and no stitching (`voice.mjs:37-45`, `src/commands/video.mjs:242`). ElevenLabs defaults to `eleven_multilingual_v2` (`voice.mjs:11`), whose 10,000-character limit is below a 2,000-word script. The model can be overridden with `ELEVENLABS_MODEL`.
- ElevenLabs uses the non-streaming JSON response, so 13 minutes of base64 MP3 plus about 12,000 per-character timings arrive in one body. No request timeout is set; whether a long render fits inside ElevenLabs' or Node fetch's limits is Unconfirmed.
- Fish: `parseFishEvents` keys pieces by `chunk_seq`, adds `chunk_audio_offset_sec`, and *replaces* `segments` per chunk (`voice.mjs:48-65`). That matches the documented replace-not-append rule, so long input is already handled in principle (not tested on long input).
- Output is MP3 at 44.1 kHz (`voice.mjs:38`, `voice.mjs:71`). YouTube recommends 48 kHz audio (Q1). ElevenLabs offers `pcm_48000`/`wav_48000`/`opus_48000_*`, and Fish offers 48 kHz only as Opus.
- Timing check: `seconds > OUTPUTS[name].maxSeconds - 0.5` (`src/commands/video.mjs:249`). It is tied to the reel and story limits.
- Subtitles: `SUBTITLE = { maxWords: 3, ... }` and one caption per word (`voice.mjs:125-150`). That is the story's style, and it becomes a very large number of overlays at long length (Q5).
- Splitting one script across several requests means the word timings of each piece have to be shifted by the running audio length, and the pieces have to be joined. The Fish code already does this for its server-side chunks; the ElevenLabs path has nothing like it.

## Q7. What in the current engine assumes vertical or short

| Place | What it assumes |
| --- | --- |
| `src/video/plan.mjs:43` | `OUT = { width: 1080, height: 1920, fps: 30 }`: one output shape for every video, imported everywhere |
| `src/video/plan.mjs:10` | `OUTPUTS` is only `reel` (100 s, clip sound) and `story` (30 s). Unknown names are refused (`plan.mjs:119`, `commands/video.mjs:207-208,231-232`) |
| `src/video/plan.mjs:103` | `buildPlan` creates exactly those outputs, each with `maxSeconds` |
| `src/video/plan.mjs:30,32,104,189` | Music and voice-over rules are keyed on the names `reel`/`story` (`needsMusic`, `voiceoverName`, voice-overs whose name matches /reel/i are skipped for the story, `music: false` only on reel) |
| `src/video/plan.mjs:153-154` | Total length is checked against the per-output cap from code |
| `src/video/plan.mjs:165-171` | Rim-label checks use "the 1080x1920 video" and `RIM_MARGIN` against `OUT` |
| `src/video/plan.mjs:14-17` | Loudness constants are tuned for short phone video ("the usual loudness of phone video", `:16`) |
| `src/video/render.mjs:15-22` | `resolveCrop` defaults to the largest centred area of `OUT`'s ratio. It works for any ratio, so 16:9 from a 16:9 clip would be the full frame, but its comment and the docs say 9:16 |
| `src/video/render.mjs:25,88,94,342` | Frame counting, `fps=30` and `-r 30` everywhere. 59.94 to 30 conversion (Q1) |
| `src/video/render.mjs:51-72` | Swipe is built on `OUT.width` (generic) and tuned for a vertical whip pan (`SWIPE.blur 40`) |
| `src/video/render.mjs:93-94,342` | Two full libx264 encodes (parts, then overlay pass) at `medium`/CRF 18. No GOP, profile or colour tags (Q1) |
| `src/video/render.mjs:171,253` | Audio at 44.1 kHz, AAC 192k (YouTube: 48 kHz) |
| `src/video/render.mjs:221-223` | Music: `-stream_loop -1` and a hard trim, 1 s fade in and up to 2 s fade out. Tracks are 2 to 4.5 min (`assets/music/README.md:3`), so a 10-minute video loops a track with a hard seam |
| `src/video/render.mjs:226-239` | One voice-over file that "plays from the start of the video" (`cut-plan.md:54`). No placement by chapter or timeline |
| `src/video/render.mjs:310-340` | One PNG input and one overlay per caption (Q5) |
| `src/video/render.mjs:348-355` | The output must be within `OUTPUTS[name].maxSeconds` and exactly `OUT.width x OUT.height` |
| `src/video/captions.mjs:11-31` | Every caption position and size is measured on the 1080x1920 reel (step `centerY 1430`, subtitle `centerY 1500`, label `apexY 372` with a 1100 radius, website `centerY 1426`, `maxWidth` 880 to 940) |
| `src/video/captions.mjs:203` | Clock centred at 540,960 (the middle of 1080x1920) |
| `src/video/captions.mjs:242` | Caption SVG canvas is `OUT.width x OUT.height` |
| `src/video/logo.mjs:11-13,26` | Logo size and offsets "measured from the team's published Shrimp Fried Rice reel" (231 px wide, 65 px from the right, 61 px from the top) on 1080x1920 |
| `src/video/steady.mjs:8,151` | Shake measured "in pixels of the finished 1080x1920 video". `scale = 1080 / crop.width` is hard-coded, not taken from `OUT` |
| `src/video/shake.mjs:6-7,177` | Shake check compares "each segment's 9:16 crop". The jolt size is reported as `* 1080 / SHAKE.width` |
| `src/video/voice.mjs:11,37-45,125` | Single-request ElevenLabs with the multilingual_v2 default, 44.1 kHz MP3, and 3-word story subtitles (Q6) |
| `src/commands/video.mjs:44,53` | `subtitles.srt` holds every caption (labels, steps, per-word duplicates) (Q2) |
| `src/commands/video.mjs:249` | Voice-over length is checked against the reel or story cap |
| `src/commands/video.mjs:270` | CLI usage text names only `--only=reel,story` |
| `skills/cirg-create-short-videos/references/cut-plan.md:43,49,57` | Plan format docs: crop "scaled to 1080x1920", rim coordinates "in pixels of the finished 1080x1920 video", output "H.264, 1080x1920 (Full HD), 30fps" |
| `skills/cirg-create-short-videos/SKILL.md:22` | "Both videos are Full HD (1080x1920)" |
| `docs/adr/0014-video-engine-bundled-ffmpeg.md:14` | "Output is always H.264, 1080x1920, 30fps" |
| `GLOSSARY.md:29-31` | Reel and story are defined as vertical, and the output folder as 1080x1920 at 30 fps |
| `GLOSSARY.md:19`, `src/images/roles.mjs:43` | No 16:9 image role exists for a YouTube thumbnail (closest: `featured` 1024x683, 3:2) |

Things that are *not* tied to the vertical format: the clip contact sheets and scene detection (`render.mjs:367-377`), the per-part grade (`render.mjs:30-37`), the concat-and-copy join (`render.mjs:290-295`), the audio ducking graph (`render.mjs:177,226-235`), `probe` (`ffmpeg.mjs:50-77`), and the plan's `clips` facts. A 1920x1080 source fills a 1920x1080 output with no crop at all, so the `crop` field becomes optional framing rather than required reframing.

---

## Open decisions for the team

1. **Frame rate of the YouTube video.** 30 (as today), 29.97 (an exact half of 59.94), or 59.94 (as recorded, which YouTube recommends but doubles encode time)?
2. **Bitrate and encoder settings.** Keep CRF 18 / `medium`, or target YouTube's numbers (8 or 12 Mbps), add a closed GOP of half the frame rate, 2 B-frames, BT.709 tags and `-use_editlist 0`? Use a hardware encoder when one is present, or always libx264 so every machine matches (ADR 0014's reasoning)?
3. **Audio sample rate.** Move to 48 kHz for the YouTube output only, or for all outputs?
4. **Captions.** Burned-in step captions or labels, an uploaded caption file (SRT or WebVTT), or both? If a file, which text goes in it (voice-over only, or steps too) and in what grouping (sentences rather than per-word frames)?
5. **Subtitle drawing at long length.** Keep one PNG overlay per caption, switch to libass `subtitles` with a generated ASS file, or have no word-by-word subtitles on the long video?
6. **Chapters.** Generate the description chapter list from the plan's step timing? Also embed MP4 chapters (unconfirmed benefit)? What minimum step length, given the 10 s rule?
7. **Thumbnail.** Add a 16:9 role (for example 3840x2160 or 1280x720) to the image skill, take a frame from the video, or leave it to the editor?
8. **End screen window.** How long should the closing section run (5 to 20 s), and should the burned-in end card change to leave room for YouTube end-screen elements?
9. **Voice-over on long-form.** Always, optional, or none (music and step captions only)? Which ElevenLabs model, given the per-request limits: v4 (100k), Flash v2.5 (40k), or Multilingual v2 (10k) with splitting and request stitching? Or Fish? Should a recorded human voice-over be allowed, given the "Not built yet" note on subtitles for recordings?
10. **AI disclosure.** Set `containsSyntheticMedia` (or tick the Studio box) when a TTS voice is used, or not, given that YouTube's lists do not name a stock TTS narrator?
11. **Music licence.** Confirm with the licensor that the 28 bundled tracks cover monetized YouTube long-form, or use a different source for YouTube (for example YouTube's Audio Library)? How should a track shorter than the video be handled: loop with a crossfade, chain several tracks, or music only under some sections?
12. **Loudness target for the final mix.** Measure and level the whole mix (two-pass `loudnorm` or `ebur128` check) to a stated target, for example around -14 to -16 LUFS integrated, given that YouTube publishes none? Or keep per-layer levelling only?
13. **Length cap and verification.** Fix a maximum (15 min fits unverified accounts), or require a verified channel and allow longer?
14. **Engine shape.** Make the output shape and frame rate part of each output (for example a `youtube` output next to `reel`/`story`) or a separate pipeline? Should caption, logo and clock styles get a 16:9 layout measured from a reference, and is there a reference long-form video to measure from?
15. **Reuse of footage.** Is posting the reel (as a Short) and the long video from the same footage acceptable, given that YouTube's reused-content policy does not address a creator's own footage?
