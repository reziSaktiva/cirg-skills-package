# `cirg posts`: commands, found file, captions file, record

Run as `npm run cirg:posts -- <subcommand> <recipe> <flags>`. A flag with a value is always written with an equals sign (`--found=<file>`); the `--` after the script name is required. The recipe is its folder name (for example `air-fryer-garlic-bread`).

## Commands

| Command | Does |
| --- | --- |
| `plan <recipe> [--outputs=reel,story] [--versions=reel:2]` | Without `--found`: names the versions it will post and what to read from Buffer, exit 5. |
| `plan <recipe> --found=<file> [--captions=<file>] [--again=<target>]` | Checks every value and prints the draft posts. Exit 0: all fine. Exit 1: something in `refused` must be fixed first. Exit 4: a version would go again to a channel it already went to (`needsYes`); run again with `--again=<target>` only after the editor's yes. A plain error (a bad found file, a missing captions file) also exits 1. |
| `record <recipe> --target=<id> --post-id=<id> --channel=<id> [--status=draft] [--version=N] [--file=<name>] [--via=buffer] [--scheduled-at=<time>] [--notes=<text>]` | Writes the post into `buffer.json` of that version (the newest unless `--version`). The same `--post-id` again updates its entry. |
| `schedule <recipe> --posts=<post IDs> [--at="<time>"] [--found=<file>]` | Prints the change that puts the named drafts in Buffer's queue, or at a named time. Exit 5: read the account first. Exit 1: a post cannot be scheduled, or the time is past. |
| `schedule <recipe> --posts=<post IDs> --done [--due=<time>]` | After Buffer made the change: records the scheduled status and time. |
| `list <recipe> [--status=scheduled]` | What was posted for the recipe and where each post stands, from the records. |
| `board [--found=<file> --choose="<board name>"]` | Without flags: the saved default Pinterest board. With both: saves the board the editor picked. |

Exit 5 means nothing was decided: read what it names, save the found file, run again. Exit 4 means the editor must say yes first and nothing was printed to create for that post.

Targets (the keys of the captions file and the values of `--target` and `--again`): `instagram-reel`, `tiktok`, `youtube-short` and `facebook-reel` (output `reel`); `instagram-story` and `facebook-story` (output `story`); `youtube-full` (output `full`); `instagram-post` and `pinterest` (the images of the same names). `--outputs` takes the outputs and `--versions` the output and a number, `reel:2`.

## Found file

Default place: `projects/<recipe>/posts/buffer-found.json` (the exit-5 answer names it). JSON written by you from Buffer's answers; keys it does not know are kept and ignored.

```json
{
  "account": { "timezone": "America/New_York" },
  "channels": [ { "id": "<channel ID>", "service": "instagram", "name": "<channel name>" } ],
  "pinterestBoards": [ { "serviceId": "<board ID>", "name": "<board name>" } ]
}
```

`service` is the network: `instagram`, `facebook`, `tiktok`, `youtube` or `pinterest`. Keep one channel per network; when the account has two for a network, ask the editor which and save only that one.

## Captions file

Default place: `projects/<recipe>/posts/captions.json`. One object keyed by target ID; each value holds that target's approved words. Keys for targets not being posted are ignored.

```json
{ "instagram-reel": { "text": "Approved caption, exactly as the editor saw it." } }
```

## `buffer.json`

In the version's folder (`output/<recipe>/<videos|images>/<output>/v-N/buffer.json`), written only by `record`. Read it to see what was already posted from a version.

```json
{ "posts": [ {
  "postId": "<Buffer post ID>", "target": "instagram-reel", "channelId": "<channel ID>",
  "network": "instagram", "type": "reel", "status": "draft", "scheduledAt": null,
  "via": "buffer", "file": "reel.mp4", "notes": null, "createdAt": "<ISO time>"
} ] }
```

`status` is `draft`, `scheduled`, `sent` or `error`. `via` is `buffer`, or `youtube-studio` when the editor uploaded the full video by hand.
