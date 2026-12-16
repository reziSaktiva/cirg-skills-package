# 0028. On macOS the video tool uses Homebrew's ffmpeg

Status: accepted (an exception to 0014)

The `ffmpeg-static` build for macOS has no stabiliser (vidstab) and no subtitles filter (libass). The Windows and Linux builds have both. The CI matrix (ADR 0024) found it: on a Mac, shaky shots were left unsteadied and nothing said so. So on macOS the video tool uses Homebrew's ffmpeg (`/opt/homebrew/bin/ffmpeg`, or `/usr/local/bin/ffmpeg` on Intel Macs) when it is installed, and the bundled one otherwise (`src/video/ffmpeg.mjs`). It never uses any other ffmpeg on the machine, so every Mac runs the same, known build.

- The doctor checks that the ffmpeg in use has the stabiliser and subtitles filters, and only when the videos job is chosen. On a Mac without them, videos is NOT READY with the fix "brew install ffmpeg".
- `cirg-setup` asks first, then runs `brew install ffmpeg` itself, the same way it installs Node. It never installs Homebrew; without it, the editor is pointed to brew.sh or the team lead.
- CI installs Homebrew's ffmpeg on the macOS runners, and the install check lists the filters of the ffmpeg the tool picks.

## Considered Options

- Another prebuilt Mac binary with vidstab and libass, downloaded at install. Dropped: no maintained source we could pin, and a download we would have to host and keep up to date.
- Leaving steadying and subtitles off on Macs. Dropped: the reel and story would differ by computer, without a word.

## Consequences

- Mac editors who make videos have one more install (Homebrew's ffmpeg, a few minutes). Homebrew's version moves with `brew upgrade`, so Mac output can differ slightly from Windows. The format stays the same (H.264, 1080x1920, 30fps).
