# Scheduling, listing and posting twice

Run as `npm run cirg:posts -- <subcommand> <recipe> <flags>`; values are written with an equals sign. Everything here only prints or writes the records in `buffer.json`: `cirg` never calls Buffer. You make the change in Buffer with the values it prints.

## What the editor sees before "yes, schedule"

For each named post, in plain words: the channel (`channelName`, or the network if it is missing), the text (from `get_post`), and the time: "in Buffer's queue, the next free slot of the channel" or the `when` line it printed ("Sunday 20 December 2026, 17:00 in America/New_York"). One question for all of them: "Ready to schedule these?". Nothing is scheduled before that yes, and a different time than the one shown needs a new run and a new yes.

## `schedule`

`schedule <recipe> --posts=<post ID,post ID> [--at="<time>" --found=<file>]`

| Part | Meaning |
| --- | --- |
| `--posts` | The IDs of the posts the editor named (from `list`). Only these are touched. An ID that was never recorded is an error. |
| no `--at` | Buffer's queue: `editPost` is `{ postId, mode: "addToQueue" }`. Buffer picks the channel's next free slot. |
| `--at="2026-12-20 17:00"` | A time on the Buffer account's clock (its time zone from the found file, `account.timezone`). `editPost` is `{ postId, mode: "customScheduled", dueAt }`, with `dueAt` written in that zone, like `2026-12-20T17:00:00-05:00`. |
| `--at` with an offset | A time with `Z` or an offset (`2026-12-20T22:00:00Z`) is exact and is turned into the account's zone. |
| `--found=<file>` | The found file, with `account.timezone`. A run with `--at` and no found file exits 5: read the account with `get_account`, save it (`references/formats.md`), run again. |

Exit 0 prints `changes`, one per post, each with `channelId`, `when` and `editPost`, and a `done` command. Exit 1 prints `refused` and no changes, and nothing is scheduled: a post that is already scheduled, sent or in error, or (as a plain error) a time in the past, a time that does not exist where the clocks change, a time it cannot read, a found file with no time zone. Say the reason in one sentence and ask the editor again.

Call `edit_post` with the printed `editPost` and nothing else. The time of the change is the queue or the named time: never `shareNow` or `shareNext`, and never `delete_post`. If `edit_post` says the post stays a draft, tell the editor and stop; do not guess another field.

### After Buffer made the change

Run each post's `done` command: `schedule <recipe> --posts=<post ID> --done [--due=<time>]`. It records `status: scheduled` and the time in `buffer.json` and keeps the rest of the entry (file, notes, via). For a named time the printed command already holds `--due`. For a queued post write `--due=` with the time Buffer shows for it (an ISO time with its offset); with none, leave `--due` out and the record says it is in the queue. A post that is sent or in error is refused.

## `list`

`list <recipe> [--status=scheduled]` prints `summary` and `posts`, each with its ID, output, version, target, channel, `status` (draft, scheduled, sent, error), `scheduledAt`, file and notes. It reads `buffer.json` of every version, not Buffer: say so if the editor wants what Buffer shows now. Answer "what's scheduled?" by channel and time in plain words, and say which posts are still drafts.

## Posting a version again

`plan` checks `buffer.json` before it prints a post. A version that already has a draft, a scheduled or a sent post for the same target and channel (an earlier post in error does not count) is held back: the run exits 4, prints `needsYes` with a `warning` and the earlier posts, and prints no post for it. Create nothing from that run.

1. Tell the editor in one sentence what went there and when, and that followers would see it twice. Ask: "Post it there again?" ("Yes, again" / "No").
2. On yes, run `plan` again with `--again=<target>` (several targets separated by commas). The post is printed with `again`, the earlier posts it repeats, and the usual flow continues. On no, leave it.
3. Another version of the output, or another channel, is never held back.
