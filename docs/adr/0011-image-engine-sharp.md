# 0011. Image editing uses `sharp`, the one runtime dependency

`cirg images` crops, resizes, overlays text and logos, and compresses JPEGs. We add `sharp` (prebuilt binaries for macOS, Windows, Linux) and drop the zero-dependency rule for this one package. The machine's own tools (`sips`, `ffmpeg`, ImageMagick) are missing or different on admins' computers, so results would vary.

## Considered Options

- `sips` / ImageMagick / `ffmpeg` called from the skill: no dependency, but not on every machine and no text or font rendering control.

## Text as outlines (`opentype.js`)

Text is not rendered by `sharp`: its SVG renderer reads fonts from the operating system, and the brand fonts are not installed on admins' computers. `cirg images` instead turns each line of text into outlined paths with `opentype.js` (pure JavaScript, the second and last runtime dependency) from the fonts bundled in the skill, then lets `sharp` draw the finished SVG. The result is identical on every machine.
