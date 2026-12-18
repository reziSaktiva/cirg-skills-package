// No double posts (ADR 0030): a version that already went to a channel is not posted there again unless the editor says yes.
// "Went to" = buffer.json of that version holds a post for the same target and channel that did not end in an error.
import { readRecord } from './record.mjs';

/** The posts already recorded for this version, target and channel (drafts, scheduled and sent ones; not errors). */
export const earlierPosts = (output, targetId, channelId) =>
  readRecord(output.dir).posts.filter((p) => p.target === targetId && p.channelId === channelId && p.status !== 'error');

/** The targets the editor said yes to repeat, from --again=<target,target>. Throws a plain sentence for a flag that is not one. */
export function parseAgain(flag, targets) {
  if (flag === undefined) return [];
  if (typeof flag !== 'string' || !flag.trim()) throw new Error('--again needs the targets the editor said yes to post again, written as --again=instagram-reel (put -- before the flags: npm run cirg:posts -- plan ...)');
  const ids = flag.split(',').map((s) => s.trim()).filter(Boolean);
  for (const id of ids) if (!targets.some((t) => t.id === id)) throw new Error(`--again: "${id}" is not a target. Targets: ${targets.map((t) => t.id).join(', ')}.`);
  return ids;
}

const slim = (p) => ({ postId: p.postId, status: p.status, scheduledAt: p.scheduledAt ?? null, createdAt: p.createdAt ?? null });
const state = (p) => (p.status === 'scheduled' ? `scheduled${p.scheduledAt ? ` for ${p.scheduledAt}` : ''}` : p.status === 'sent' ? 'sent' : 'waiting as a draft');

/** What plan prints for a post that needs the editor's yes: the target, the earlier posts and a plain warning. */
export function duplicate({ output, target, post, earlier }) {
  const where = post.channelName ?? post.channelId;
  const was = earlier.map((p) => state(p)).join('; ');
  return {
    target: target.id, output: output.id, version: output.version, channelId: post.channelId, channelName: post.channelName,
    earlier: earlier.map(slim),
    warning: `This ${output.label} (${output.version}) has already gone to ${where}: ${was}. Posting it there again would show followers the same post twice. Ask the editor; if they say yes, run plan again with --again=${target.id}.`,
  };
}
