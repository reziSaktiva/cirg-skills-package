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

## Not yet verified: found on macOS, 2026-12-16

Tested on a Mac (macOS 26.5, Apple silicon, Node 26, npm 11.20) and in this PR's macOS CI runners. **The premise above does not hold any more:** Homebrew core's `ffmpeg` (9.0.1 here) is a slim build, with no `--enable-libvidstab` and no `--enable-libass`. So `brew install ffmpeg` does not add the stabiliser or the subtitles filter.

- `npm test`: 250 of 251 pass. The failure is `a shaky shot is found on its raw clip and steadied before the join` (`test/video.test.mjs`): nothing is steadied, because vidstab is missing. The macOS CI job fails the same way.
- Release-file install check (`npm pack`, install into an empty folder, `init --agent claude,codex,cursor`, `scripts/ci-install-check.mjs`): 16 of 17 pass. `ffmpeg has the video filters` fails (missing: vidstabdetect, vidstabtransform, subtitles). The macOS CI job fails the same way.
- The doctor says Short videos is NOT READY and gives the fix "brew install ffmpeg". That ffmpeg is already installed, so the fix goes in a circle, and the `TROUBLESHOOTING.md` row for this message gives the same advice.
- Possible fix, not decided: the `homebrew-ffmpeg/ffmpeg` tap has libass on by default and vidstab behind `--with-libvidstab` (`brew tap homebrew-ffmpeg/ffmpeg`, `brew uninstall ffmpeg`, `brew install homebrew-ffmpeg/ffmpeg/ffmpeg --with-libvidstab`). It builds from source (slow) and installs to the same path, so `pickFfmpeg` would not change.
