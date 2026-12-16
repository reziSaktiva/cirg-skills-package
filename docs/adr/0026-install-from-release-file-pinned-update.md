# 0026. Install from a release file, pinned; `cirg update` moves it

Status: accepted (supersedes the install command of 0001 and the version pinning of 0006)

Editors install the `cirg.tgz` file attached to each GitHub Release. It is the output of `npm pack`, and the Tag release workflow attaches it. The setup guide runs `npm install --save-dev <releases/latest/download/cirg.tgz>`, then `npx --no-install cirg init`. `init` pins `package.json` to that exact version's file. `cirg update` (or "update cirg") installs the newest release file and runs `init` again for the saved agents; `.env` and the editor's work are kept. The doctor says when a newer release exists. It stays quiet offline and never fails because of an update.

- **No Git.** npm installs a `git+https` dependency with a full clone, so editors needed Git, and every install downloaded the whole history and every video. A release file needs only Node, and there is one download.
- **Smaller download.** `.npmignore` controls what goes into the file. Of the example videos, the release ships the 5 smallest reels and the 5 smallest stories (the team lead's choice). The rest stay in the repo. A test checks the list.
- **Install scripts.** npm 11 warns about dependency install scripts and is moving to block them. `init` writes `allowScripts` for `ffmpeg-static` and rebuilds it when its binary is missing.
- **No npm registry.** The repo is public, but the package carries brand fonts (ADR 0013) and is for one team, so it is not published to npm.

## Considered Options

- `export-ignore` in `.gitattributes` to leave the videos out. Dropped: it does nothing, because npm clones a git dependency instead of using `git archive`.
- Installing from a branch or tag over git, as before. Dropped: it needs Git and makes the big download.

## Consequences

- `releases/latest/download/cirg.tgz` works only from the first release that has the file attached. Older tags have none.
- An old Claude Desktop plugin, a zip uploaded by hand, cannot be detected from the work folder, so `cirg-setup` tells the editor to remove it.
