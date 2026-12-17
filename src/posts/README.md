# `cirg posts`: how it is built and how to add to it

`cirg posts` prepares posts for Buffer (ADR 0030). The agent reads and writes Buffer with its MCP sign-in; this code never calls Buffer. It decides every value from a **found file** (what the agent read) and a **captions file** (what the editor approved), and prints the exact drafts to create (ADR 0027). Every post is a draft: a post with `mode`, `shareNow` or no `saveToDraft: true` makes the command stop with an internal error.

Pieces are found by folder, so adding one is adding a file and editing no shared list:

| Folder | One file is | Add it to |
| --- | --- | --- |
| `src/posts/sub/<name>.mjs` | a subcommand: `cirg posts <name> ...` (`plan`, `record`, `schedule`, `list`) | a new subcommand |
| `src/posts/targets/<id>.mjs` | one network target, such as `instagram-reel` | a new network or post type |
| `src/posts/prepare/<nn>-<name>.mjs` | a step run on the file before posting, in file-name order | a step such as the upload copy |

`src/commands/posts.mjs` only forwards to `sub/`. `src/cli.mjs`, `init.mjs` and `outputs.mjs` need no edit for a new target or subcommand.

## Add a target

Create `src/posts/targets/<id>.mjs` (the file name is the ID; a mismatch is an error). Export:

```js
export default {
  id: 'instagram-reel',
  output: 'reel',          // one of src/posts/outputs.mjs: reel, story, full, pinterest, instagram-post
  network: 'instagram',    // the Buffer service: instagram, facebook, tiktok, youtube, pinterest
  type: 'reel',            // the post type on that network; goes into buffer.json
  needs: ['account', 'channels'],   // what the agent must read: ids of NEEDS in found.mjs (account, channels, boards)
  build({ output, found, captions, upload, now, recipe }) {
    // -> { post: { channelId, channelName, createPost, summary } }   a draft
    //  | { skip: 'plain note' }          nothing to post, and why (exit stays 0)
    //  | { refuse: 'plain reason' }      the editor or agent must fix this first (exit 1)
  },
};
```

- `captions` is `captionsFile[id]` (may be undefined: refuse with a plain reason). The captions file is keyed by target ID, so a target never needs a change to the format.
- `found` is the normalised found file: use `pickChannel(found, 'instagram', 'Instagram')` from `found.mjs`.
- `createPost` is what the agent passes to Buffer's `create_post`. It must have `saveToDraft: true` and no `mode`. Put the network's limits (caption, title, forbidden characters) in the target file, with their source; there is no shared limits file.
- `upload` is the prepare state: `upload.rel` is the file to send, `upload.bytes` its size, `upload.notes` notes to pass on. Do not call ffmpeg or the network in `build`.
- A new output only needs its target; `outputs.mjs` already knows all five outputs and finds the newest version (or `--versions=reel:2`).

`needs` that no `NEEDS` entry names are ignored, so add the entry in `found.mjs` first when a ticket introduces a new thing to read (the three Buffer needs, including Pinterest boards, are defined).

## Add a prepare step

`src/posts/prepare/<nn>-<name>.mjs`, run on each output's file in file-name order, before any target builds. Export `default async function (state)` and return `{ refuse: 'plain reason' }` to stop, or nothing. `state` is `{ cwd, recipe, output, file, rel, name, bytes, notes, limits }`; a step that makes a smaller file sets `file`, `rel`, `name` and `bytes` (and never touches the version's own file). `50-limit.mjs` refuses what is over Buffer's 100 MB, so an upload copy goes in an earlier file: `20-upload-copy.mjs` makes `<type>-upload.mp4` (95% of the limit, 128 kbps audio) for a video over the limit, reuses one that fits, and refuses when even the copy would not fit (`test/posts-upload-copy.test.mjs`). The `limits` object comes from the command's `limits` option; tests pass small limits (`posts({ ..., limits: { uploadBytes: 100 } })`) so no test needs a 100 MB file.

## Add a subcommand

`src/posts/sub/<name>.mjs` with `export default async function ({ args, flags, cwd, now, limits })` returning the exit code (args exclude the subcommand name). Print JSON for the agent; throw an `Error` with a plain sentence for a problem it should explain. Add its row to `skills/cirg-schedule-posts/references/formats.md` (a new file for a big one) and its own section to `SKILL.md`, never another ticket's.

## Formats (full text in `skills/cirg-schedule-posts/references/formats.md`)

- **Flags**: values only as `--name=value`. `plan <recipe> [--outputs=a,b] [--versions=reel:2,story:1] [--found=<file>] [--captions=<file>]`; `record <recipe> --target --post-id --channel [--status] [--version] [--file] [--via] [--scheduled-at] [--notes]`.
- **Exit codes**: 5 read Buffer first (nothing decided), 1 something to fix (`refused`, or a thrown plain error), 0 ok.
- **Found file** `projects/<recipe>/posts/buffer-found.json`: `{ account: { timezone }, channels: [{ id, service, name }], pinterestBoards?: [{ serviceId, name }] }`. Extra keys are kept and ignored.
- **Captions file** `projects/<recipe>/posts/captions.json`: `{ "<target id>": { "text": "...", ...a target's own fields, such as "title" } }`.
- **`buffer.json`** in each version's folder: `{ posts: [{ postId, target, channelId, network, type, status, scheduledAt, via, file, notes, createdAt }] }`; `status` is draft, scheduled, sent or error; `via` is buffer or youtube-studio. Written only by `record` (`src/posts/record.mjs`: `readRecord`, `saveRecord`, which updates by `postId`). Later tickets fill fields; they do not rename or add required ones.

## Instagram caption limit (the research note did not have it)

2,200 characters. Source: Buffer's Character Limits guide, https://developers.buffer.com/guides/character-limits.md, read 2026-12-17 (row "Instagram | 2,200 | 2,200": post text and first comment; one limit for Reels and posts). Buffer counts UTF-16 code units, and on Instagram each line break counts as 2. Also from that page: TikTok with a video 2,200 (photo posts 4,000), Facebook 5,000, Pinterest 500 with a 100-character title, YouTube title 100 and description 5,000, with no `<` or `>` in either.

## Tests

`test/posts-fixtures.mjs` builds a work folder with generated outputs and found files; use it, never a real render and never a real Buffer. It exports `workFolder`, `capture` (runs a command, returns `{ code, printed, json }`), `writeClip`, `writeImage`, `writeVideoVersion(d, 'reel', 2)`, `writeImageVersion`, `reelFolder`, `foundOf([...services])`, `channel`, `writeFound`, `writeCaptions`, and `lf`/`readLf` to compare text with CRLF turned into LF (checkouts on Windows may have CRLF). One test file per ticket, `test/posts-<topic>.test.mjs`, driving `posts({ args, flags, cwd, now, limits })`: pass `now` for time and `limits` for sizes.

## Reel and story targets (#125)

Targets `instagram-reel`, `tiktok`, `youtube-short`, `facebook-reel` (output `reel`) and `instagram-story`, `facebook-story` (output `story`). Each file holds its network's limits with their source. Shared helpers, each its own file: `caption.mjs` (`checkWords`: one text against a limit), `youtube-text.mjs` (title 100, description 5,000, no `<` `>`; the long-video target reuses it), `ai-label.mjs`, `cover.mjs`, `story.mjs`.

- **Length**: `prepare/10-duration.mjs` probes each video and sets `upload.seconds`; `facebook-reel` returns `{ skip }` over 90 s, and the stories refuse over 60 s.
- **Cover**: `cover.mjs` takes the middle of the first segment of `v-N/assets/cut-plan.json` (there is no "hero" field; the hero is the first shot of every reel and story). A version without that file gets no cover. It prints as `createPost.assets.videos[0].metadata.thumbnailOffset` in ms, only on `instagram-reel` and `tiktok`; the agent adds the uploaded file's ID to that entry. YouTube, Facebook and the stories take no frame.
- **AI-generated label**: off. The editor's yes is `"aiGenerated": true` under the target in the captions file (read by `ai-label.mjs`); Instagram, TikTok and YouTube targets set `isAiGenerated`, the Facebook targets set nothing and say so in `summary`.
- A story has no caption: its target builds no `text` and ignores any in the captions file.
- Tests: `test/posts-networks.test.mjs`. `test/posts.test.mjs` narrows every plan to `instagram-reel`, since the reel now has four targets.

## Full video (#129)

Target `youtube-full` (output `full`, type `regularVideo`): an **unlisted** YouTube long-video draft, category 26, not made for kids, title and description through `youtube-text.mjs`, AI label off unless `"aiGenerated": true`. The captions key is `youtube-full` (`title`, `text`). A big file gets `full-upload.mp4` from the same prepare step as the reel. Whether Buffer can post a 16:9 video as a long video is untested (ADR 0030), so the skill has a YouTube Studio route (`skills/cirg-schedule-posts/references/full-video.md`): `record --via=youtube-studio` needs no `--post-id` (it makes `youtube-studio-<time>`) and no `--channel`, and the status defaults to `sent`. Tests: `test/posts-full.test.mjs`.
