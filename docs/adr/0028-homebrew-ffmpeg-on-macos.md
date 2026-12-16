# 0028. On macOS the video tool uses the homebrew-ffmpeg tap build

Status: accepted (an exception to 0014)

The `ffmpeg-static` build for macOS has no stabiliser (vidstab) and no subtitles filter (libass). The Windows and Linux builds have both. The CI matrix (ADR 0024) found it: on a Mac, shaky shots were left unsteadied and nothing said so. So on macOS the video tool uses Homebrew's ffmpeg (`/opt/homebrew/bin/ffmpeg`, or `/usr/local/bin/ffmpeg` on Intel Macs) when it is installed, and the bundled one otherwise (`src/video/ffmpeg.mjs`). It never uses any other ffmpeg on the machine, so every Mac runs the same, known build.

Homebrew core's `ffmpeg` is a slim build with neither vidstab nor libass, so it is not enough. Macs install the `homebrew-ffmpeg/ffmpeg` tap build instead, which has libass by default, with vidstab turned on (`BREW_FFMPEG_INSTALL` in `src/video/ffmpeg.mjs`):

```
brew tap homebrew-ffmpeg/ffmpeg && (brew uninstall --ignore-dependencies ffmpeg || true) && brew install homebrew-ffmpeg/ffmpeg/ffmpeg --with-libvidstab
```

It replaces core's ffmpeg at the same path, so the tool finds it with no setting.

- The doctor checks that the ffmpeg in use has the stabiliser and subtitles filters, and only when the videos job is chosen. On a Mac without them, videos is NOT READY with that command as the fix.
- `cirg-setup` asks first, then runs the command itself, the same way it installs Node. It never installs Homebrew; without it, the editor is pointed to brew.sh or the team lead.
- CI installs the same build on the macOS runners, and the install check lists the filters of the ffmpeg the tool picks.

## Considered Options

- Homebrew core's `brew install ffmpeg`. The first choice, dropped on 2026-12-16: tested on a Mac (macOS 26.5, Apple silicon) and on the macOS CI runners, core's ffmpeg 9.0.1 has no `--enable-libvidstab` and no `--enable-libass`. The steadying test and the install check failed, and the doctor's fix went in a circle on a Mac that already had it.
- Another prebuilt Mac binary with vidstab and libass, downloaded at install. Dropped: no maintained source we could pin, and a download we would have to host and keep up to date.
- Leaving steadying and subtitles off on Macs. Dropped: the reel and story would differ by computer, without a word.

## Consequences

- Mac editors who make videos have one more install, and a slow one: a tap build with an option is built from source on the Mac (it needs the Xcode command line tools, which Homebrew already installs). It replaces any core ffmpeg on that Mac.
- Homebrew's version moves with `brew upgrade`, so Mac output can differ slightly from Windows. The format stays the same (H.264, 1080x1920, 30fps).
- The tap is a third party, not Homebrew core. If it drops `--with-libvidstab` or libass, the CI macOS jobs fail on the filter check.
