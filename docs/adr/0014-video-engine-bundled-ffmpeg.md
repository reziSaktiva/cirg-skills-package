# 0014. Video editing uses a bundled ffmpeg (`ffmpeg-static`)

Status: accepted, except on macOS, where Homebrew's ffmpeg-full is used (ADR 0028).

`cirg video` cuts, joins, speeds up and encodes clips into the reel and story. We add `ffmpeg-static` (a prebuilt ffmpeg binary per platform) as a runtime dependency and call that binary, never the machine's own `ffmpeg`. Admins install nothing, and every machine encodes the same way, for the same reason as [0011](0011-image-engine-sharp.md).

## Considered Options

- Require admins to install ffmpeg, with `cirg-setup` checking for it: smaller package, but an extra setup step, and different ffmpeg versions and encoders (for example no `libx264`) give different results on different computers.

## Consequences

- The package grows by one ffmpeg binary per platform.
- Reel and story are always H.264, 1080x1920, 30fps (see `GLOSSARY.md`: reel, story), so they play everywhere. The full video is H.264, 1920x1080 at the footage's 59.94fps ([0029](0029-full-video-third-cut-plan-output.md)).
