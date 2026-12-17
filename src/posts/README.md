# `cirg posts`: how it is built and how to add to it

`cirg posts` prepares posts for Buffer (ADR 0030). The agent reads and writes Buffer with its MCP sign-in; this code never calls Buffer. It decides every value from a **found file** (what the agent read) and a **captions file** (what the editor approved), and prints the exact drafts to create (ADR 0027). Every post is a draft: a post with `mode`, `shareNow` or no `saveToDraft: true` makes the command stop with an internal error.

Pieces are found by folder, so adding one is adding a file and editing no shared list:

| Folder | One file is | Add it to |
| --- | --- | --- |
| `src/posts/sub/<name>.mjs` | a subcommand: `cirg posts <name> ...` (`plan`, `record`, `schedule`, `list`, `board`) | a new subcommand |
| `src/posts/targets/<id>.mjs` | one network target, such as `instagram-reel` | a new network or post type |
| `src/posts/prepare/<nn>-<name>.mjs` | a quick step that reads the file before any target builds, in file-name order | a fact a target needs, such as the length |
| `src/posts/upload/<nn>-<name>.mjs` | a step that makes the file to send, run after the targets and only when one has a post | a step such as the upload copy |

`src/commands/posts.mjs` only forwards to `sub/`. `src/cli.mjs`, `init.mjs` and `outputs.mjs` need no edit for a new target or subcommand.

## The pieces

- **Outputs** (`outputs.mjs`): the five things that can be posted, `reel`, `story`, `full` (videos) and `pinterest`, `instagram-post` (images), and where the newest version of each lives (ADR 0023). A new target for one of them needs no change here.
- **Found file** (`found.mjs`): `readFound` checks and normalises it; `NEEDS` says what the agent can be asked to read (`account`, `channels`, `boards`) and under which keys it is saved; `pickChannel(found, 'instagram')` returns the one channel of a network or the plain reason it cannot; `networkLabel` is the editor's name for a network. Keys it does not know are kept and ignored.
- **Captions file** (`captions.mjs`): keyed by target ID. `caption.mjs` (`checkWords`, `snippet`) checks one text against a limit, counted as Buffer counts (`text.mjs`). The limits themselves, with their sources, live in the target files and in `research_notes/Buffer upload/buffer_upload.md`; they are not repeated here.
- **Records** (`record.mjs`, `history.mjs`, `duplicates.mjs`): `buffer.json` in each version's folder, written by `record` and `schedule --done`, read by `list`, by the duplicate check and by `schedule`.
- **Drafts** (`draft.mjs`): `draftPost` builds the post every target returns; `ai-label.mjs` reads the editor's AI-label yes and writes its part of the summary.
- **Shared by several targets**: `youtube-text.mjs` (title, description, category), `story.mjs` (a story's length), `cover.mjs` (the cover frame), `seconds.mjs`, `size.mjs` (the upload limit and `mb`), `print.mjs` (what a subcommand prints), `live-article.mjs` and `board.mjs` (Pinterest), `time.mjs` (scheduling times).

## Add a target

Create `src/posts/targets/<id>.mjs` (the file name is the ID; a mismatch is an error). Export:

```js
export default {
  id: 'instagram-reel',
  output: 'reel',          // one of src/posts/outputs.mjs: reel, story, full, pinterest, instagram-post
  network: 'instagram',    // the Buffer service: instagram, facebook, tiktok, youtube, pinterest
  type: 'reel',            // the post type on that network; goes into buffer.json
  needs: ['account', 'channels'],   // what the agent must read: ids of NEEDS in found.mjs (account, channels, boards)
  needsCaptions: false,    // optional; leave out when the target takes words. A run of only such targets needs no captions file
  build({ output, found, captions, upload, now, recipe, cwd }) {
    // -> { post: { channelId, channelName, createPost, summary } }   a draft (return draftPost(...))
    //  | { skip: 'plain note' }          nothing to post, and why (exit stays 0)
    //  | { refuse: 'plain reason' }      the editor or agent must fix this first (exit 1)
  },
};
```

- `captions` is `captionsFile[id]` (may be undefined: refuse with a plain reason). The captions file is keyed by target ID, so a target never needs a change to the format.
- `found` is the normalised found file: use `pickChannel(found, '<network>')`.
- Return `draftPost({ channel, network, createPost, summary })` from `draft.mjs`: `createPost` holds the text, `metadata` and `assets`, and `draftPost` adds the channel and `saveToDraft: true`. Check words with `checkWords`, and put the network's limits and their source in the target file.
- `upload` is the prepare state: `upload.seconds` is the length of a video. Its `rel`, `bytes` and `notes` change after the targets build, so a target does not read them. Do not call ffmpeg or the network in `build`.
- A new output only needs its target; `outputs.mjs` already knows all five outputs and finds the newest version (or `--versions=reel:2`).

`needs` that no `NEEDS` entry names are ignored, so add the entry in `found.mjs` first when a target needs a new thing to read.

## Add a prepare or upload step

A step is `export default async function (state)` that returns `{ refuse: 'plain reason' }` to stop, or nothing. `state` is `{ cwd, recipe, output, file, rel, name, bytes, notes, limits }`, plus `seconds` after `prepare/10-duration.mjs`.

- `src/posts/prepare/<nn>-<name>.mjs` runs on each output's file before any target builds. Keep it quick and read-only; a refusal refuses every target of the output.
- `src/posts/upload/<nn>-<name>.mjs` runs once per output, after its targets, and only when one of them has a post to print: a run that ends in a refusal or a duplicate warning makes no copy. A step that makes a smaller file sets `file`, `rel`, `name` and `bytes` (and never touches the version's own file). `10-copy.mjs` makes `<type>-upload.mp4` for a video over the limit (95% of it, 128 kbps audio), reuses one that fits, and refuses when even the copy would not fit; `90-limit.mjs` refuses what is still over Buffer's 100 MB. A refusal turns the posts of that output into refusals.

The `limits` object comes from the command's `limits` option; tests pass small limits (`posts({ ..., limits: { uploadBytes: 100 } })`) so no test needs a 100 MB file.

## Add a subcommand

`src/posts/sub/<name>.mjs` with `export default async function ({ args, flags, cwd, now, limits })` returning the exit code (args exclude the subcommand name). Print JSON with `out` from `print.mjs`; throw an `Error` with a plain sentence for a problem it should explain. Add its row to `skills/cirg-schedule-posts/references/formats.md` (a new file for a big one) and the usage line in `src/cli.mjs`, and describe the step in the skill's `SKILL.md`.

## Formats

The commands, flags, exit codes, found file, captions file and `buffer.json` are written once, for the agent, in `skills/cirg-schedule-posts/references/formats.md`; `references/scheduling.md` covers `schedule`, `list` and `--again`. In short:

- Values are written `--name=value`, and the CLI is run as `npm run cirg:posts -- <subcommand> ...`.
- Exit codes: 0 ok; 1 something to fix (`refused`, or a thrown plain error); 4 a version would go again to a channel it already went to (the editor must say yes, then `--again=<target>`); 5 nothing decided yet, read Buffer first.
- The found-file and captions-file shapes are in the header of `found.mjs` and `captions.mjs`, and the record's in `record.mjs`. Later work fills fields in them; it does not rename or add required ones.

## Networks

- **Reel**: `instagram-reel`, `tiktok`, `youtube-short`, `facebook-reel`. **Story**: `instagram-story`, `facebook-story`. **Full video**: `youtube-full`. **Images**: `instagram-post`, `pinterest`. Each target file holds its network's settings and limits with their source.
- **Length**: `prepare/10-duration.mjs` probes each video and sets `upload.seconds`; `facebook-reel` returns `{ skip }` over 90 s, and the stories refuse over 60 s.
- **Cover**: `cover.mjs` takes the middle of the first segment of `v-N/assets/cut-plan.json` (there is no "hero" field; the hero is the first shot of every reel and story). A version without that file gets no cover. It prints as `createPost.assets.videos[0].metadata.thumbnailOffset` in ms, on `instagram-reel` and `tiktok`; the agent adds the uploaded file's ID to that entry. YouTube, Facebook and the stories take no frame.
- **AI-generated label**: off. The editor's yes is `"aiGenerated": true` under the target in the captions file (`ai-label.mjs`); the Instagram (reel, story, feed post), TikTok and YouTube targets set `isAiGenerated`, the Facebook targets set nothing and say so in `summary`, and Pinterest has none.
- **Story**: no caption; its target builds no `text` and ignores any in the captions file.
- **Pinterest**: the title and description, then the live article (`live-article.mjs`, found by slug on the public site; until it is published the pin waits with a `skip`), then the board (the captions file's `board`, else the default saved in `cirg.json`, `board.mjs`).
- **Full video**: `youtube-full` is an unlisted YouTube long-video draft. Whether Buffer can post a 16:9 video as a long video is untested (ADR 0030), so the skill has a YouTube Studio route (`skills/cirg-schedule-posts/references/full-video.md`): `record --via=youtube-studio` needs no `--post-id` (it makes `youtube-studio-<time>`) and no `--channel`, and the status defaults to `sent`.

## Tests

`test/posts-fixtures.mjs` builds a work folder with generated outputs and found files; use it, never a real render and never a real Buffer. It exports `workFolder`, `capture` (runs a command, returns `{ code, printed, json }`), `onlyTarget` (reads a plan as one target's), `writeClip`, `writeImage`, `writeVideoVersion(d, 'reel', 2)`, `writeImageVersion`, `reelFolder`, `foundOf([...services])`, `channel`, `writeFound`, `writeCaptions`, and `lf`/`readLf` to compare text with CRLF turned into LF (checkouts on Windows may have CRLF). One test file per topic, `test/posts-<topic>.test.mjs`, driving `posts({ args, flags, cwd, now, limits, fetchFn })`: pass `now` for time, `limits` for sizes and `fetchFn` for the site. Run the suite with `npm test`, which cleans up its temporary folders.
