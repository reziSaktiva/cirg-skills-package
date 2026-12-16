# 0028. On macOS the video tool uses Homebrew's ffmpeg-full

Status: accepted (an exception to 0014)

The `ffmpeg-static` build for macOS has no stabiliser (vidstab) and no subtitles filter (libass). The Windows and Linux builds have both. The CI matrix (ADR 0024) found it: on a Mac, shaky shots were left unsteadied and nothing said so. So on macOS the video tool uses Homebrew's ffmpeg when it is installed, and the bundled one otherwise (`src/video/ffmpeg.mjs`). It never uses any other ffmpeg on the machine, so every Mac runs the same, known build.

Homebrew's plain `ffmpeg` is a slim build with neither vidstab nor libass, so it is not enough. Macs install `ffmpeg-full` (Homebrew core), which has both: `brew install ffmpeg-full` (`BREW_FFMPEG_INSTALL`). It is keg-only, so it sits in `/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg` (`/usr/local/opt/…` on Intel Macs) beside any plain ffmpeg and replaces nothing. The tool looks there first, then at the plain `ffmpeg` paths.

- The doctor checks that the ffmpeg in use has the stabiliser and subtitles filters, and only when the videos job is chosen. On a Mac without them, videos is NOT READY with the fix `brew install ffmpeg-full`.
- `cirg-setup` asks first, then runs it itself, the same way it installs Node. It never installs Homebrew; without it, the editor is pointed to brew.sh or the team lead.
- CI installs `ffmpeg-full` on the macOS runners, and the install check lists the filters of the ffmpeg the tool picks.

## Considered Options

- Homebrew's plain `brew install ffmpeg`. The first choice, dropped on 2026-12-16: tested on a Mac (macOS 26.5, Apple silicon) and on the macOS CI runners, its ffmpeg 9.0.1 has no `--enable-libvidstab` and no `--enable-libass`. The steadying test and the install check failed, and the doctor's fix went in a circle on a Mac that already had it.
- The `homebrew-ffmpeg/ffmpeg` tap with `--with-libvidstab`. Tried and dropped the same day: an option means building from source, which needs up-to-date Xcode command line tools (it stopped on "Command Line Tools are too outdated" on the test Mac), takes a long time, and has to uninstall the plain ffmpeg first, so a failed build leaves the Mac with none.
- Another prebuilt Mac binary with vidstab and libass, downloaded at install. Dropped: no maintained source we could pin, and a download we would have to host and keep up to date.
- Leaving steadying and subtitles off on Macs. Dropped: the reel and story would differ by computer, without a word.

## Consequences

- Mac editors who make videos have one more install. `ffmpeg-full` is prebuilt for current macOS on Apple silicon (verified on macOS 26, a few minutes); on older macOS or Intel Macs without a prebuilt one, Homebrew builds it, which is slower and needs the Xcode command line tools.
- Homebrew's version moves with `brew upgrade`, so Mac output can differ slightly from Windows. The format stays the same (H.264, 1080x1920, 30fps).
