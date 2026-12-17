// cirg posts schedule <recipe> --posts=<post ID,post ID> [--at=<time>] [--found=<file>] [--done [--due=<time>]]
// Prints the exact change that schedules each post the editor named (it never changes Buffer or the records):
//   no --at   Buffer's queue: the channel's next free slot of its posting schedule
//   --at=...  a named time; written without an offset it is the Buffer account's time zone (found file: account.timezone,
//             exit 5 asks the agent to read it first), and the change carries it as an ISO time with that zone's offset
// After the agent made the change in Buffer, the same command with --done [--due=<time Buffer gave, ISO with offset>] records
// the scheduled status and time in buffer.json (what was recorded before is kept).
// Nothing is printed to do when a named post cannot be scheduled, or the time is in the past (exit 1).
// A post goes out at once only through Buffer's "share now", which this command never prints.
import { recipePosts } from '../history.mjs';
import { saveRecord } from '../record.mjs';
import { NEEDS, FORMAT, readFound } from '../found.mjs';
import { parseWhen, checkZone, inZone, describe } from '../time.mjs';
import { foundFile } from './plan.mjs';

const out = (o) => console.log(JSON.stringify(o, null, 2));

const ids = (flags) => {
  if (typeof flags.posts !== 'string' || !flags.posts.trim()) throw new Error('--posts needs the IDs of the posts the editor named, written as --posts=<post ID>,<post ID> (cirg posts list <recipe> shows them).');
  return [...new Set(flags.posts.split(',').map((s) => s.trim()).filter(Boolean))];
};

/** Why a recorded post cannot be scheduled now, or null when it is a draft (when recording, a scheduled post may be updated). */
function whyNot(p, recording) {
  if (p.status === 'draft' || (recording && p.status === 'scheduled')) return null;
  if (p.status === 'scheduled') return `It is already scheduled${p.scheduledAt ? ` for ${p.scheduledAt}` : ''}. Change its time in Buffer.`;
  if (p.status === 'sent') return 'It has already been sent, so it cannot be scheduled again.';
  return 'Buffer reported an error for it, so it is not a draft to schedule. Make the draft again with cirg posts plan.';
}

// What is printed to do must be a queue or a named time, never anything that publishes at once.
function assertScheduled(editPost) {
  const ok = (editPost.mode === 'addToQueue' && !('dueAt' in editPost)) || (editPost.mode === 'customScheduled' && typeof editPost.dueAt === 'string');
  if (!ok) throw new Error('Internal error: a change was not a queue or a named time. Nothing was printed.');
}

const ISO_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/i;

// After Buffer made the change: write the scheduled status and time into each post's buffer.json.
function done({ recipe, flags, picked, now }) {
  if (flags.at !== undefined) throw new Error('With --done the time Buffer gave the post is written --due=<time> (an ISO time with its offset), not --at.');
  if (flags.due !== undefined && (typeof flags.due !== 'string' || !ISO_OFFSET.test(flags.due.trim()) || Number.isNaN(Date.parse(flags.due)))) throw new Error('--due needs the time Buffer gave the post as an ISO time with its offset, like --due=2026-12-20T17:00:00-05:00 (put -- before the flags: npm run cirg:posts -- schedule ...).');
  const refused = picked.map((p) => ({ p, reason: whyNot(p, true) })).filter((x) => x.reason).map(({ p, reason }) => ({ postId: p.postId, target: p.target, reason }));
  if (refused.length) { out({ step: 'scheduled', recipe, recorded: [], refused }); return 1; }
  const due = flags.due?.trim() ?? null;
  const recorded = picked.map((p) => saveRecord(p.dir, {
    postId: p.postId, status: 'scheduled', scheduledAt: due,
    ...(due || p.notes ? {} : { notes: 'In Buffer\'s queue; Buffer chooses the time.' }), createdAt: now.toISOString(),
  }));
  out({ step: 'scheduled', recipe, recorded, refused });
  return 0;
}

export default async function schedule({ args, flags = {}, cwd, now = new Date() }) {
  const recipe = args[0];
  if (!recipe) throw new Error('Usage: cirg posts schedule <recipe> --posts=<post ID,...> [--at=<time>] [--found=<file>] [--done [--due=<time>]]');
  const named = ids(flags);
  if (flags.at !== undefined && (typeof flags.at !== 'string' || !flags.at.trim())) throw new Error('--at needs the time, written as --at="2026-12-20 17:00" (put -- before the flags: npm run cirg:posts -- schedule ...)');
  const known = recipePosts(cwd, recipe);
  const missing = named.filter((id) => !known.some((k) => k.postId === id));
  if (missing.length) throw new Error(`No recorded post with the ID ${missing.join(', ')} for ${recipe}. cirg posts list ${recipe} shows the posts recorded.`);
  const picked = named.map((id) => known.find((k) => k.postId === id));

  if (flags.done) return done({ recipe, flags, picked, now });

  if (flags.at !== undefined && flags.found === undefined) {
    out({
      via: 'buffer-mcp', step: 'read', recipe, read: [NEEDS.account, NEEDS.channels], foundFile: foundFile(recipe),
      format: { account: FORMAT.account, channels: FORMAT.channels },
      next: `Save what you read to the found file, then run again with --found=${foundFile(recipe)} (a time is turned into the Buffer account's time zone).`,
    });
    return 5;
  }
  const found = flags.found === undefined ? null : readFound(cwd, flags.found);
  let due = null; let zone = null;
  if (flags.at !== undefined) {
    zone = checkZone(found.account?.timezone);
    due = parseWhen(flags.at, zone);
    if (due.getTime() <= now.getTime()) throw new Error(`${describe(due, zone)} is already past. Choose a time in the future, or leave the time out to use Buffer's queue.`);
  }

  const refused = picked.map((p) => ({ p, reason: whyNot(p) })).filter((x) => x.reason)
    .map(({ p, reason }) => ({ postId: p.postId, target: p.target, reason }));
  const changes = refused.length ? [] : picked.map((p) => {
    const editPost = due ? { postId: p.postId, mode: 'customScheduled', dueAt: inZone(due, zone) } : { postId: p.postId, mode: 'addToQueue' };
    assertScheduled(editPost);
    const channelName = found?.channels.find((c) => c.id === p.channelId)?.name;
    return {
      postId: p.postId, output: p.output, version: p.version, target: p.target, network: p.network, type: p.type,
      channelId: p.channelId, ...(channelName ? { channelName } : {}),
      when: due ? describe(due, zone) : 'In Buffer\'s queue: the channel\'s next free slot',
      ...(due ? { dueAt: editPost.dueAt } : {}),
      editPost,
      done: `npm run cirg:posts -- schedule ${recipe} --posts=${p.postId} --done --due=${due ? editPost.dueAt : '<the time Buffer gave the post, if it shows one>'}`,
    };
  });
  out({ step: 'schedule', recipe, when: due ? 'time' : 'queue', ...(zone ? { timezone: zone } : {}), changes, refused });
  return refused.length ? 1 : 0;
}
