// cirg posts list <recipe> [--status=draft|scheduled|sent|error]
// What was posted for a recipe and where each post stands, read from the buffer.json files of its versions (nothing is read from
// Buffer): the answer to "what's scheduled for this recipe?". Exit 0 even when nothing was posted.
import { recipePosts, hasRecipe } from '../history.mjs';
import { STATUSES } from '../record.mjs';
import { out } from '../print.mjs';

export default async function list({ args, flags = {}, cwd }) {
  const recipe = args[0];
  if (!recipe) throw new Error('Usage: cirg posts list <recipe> [--status=scheduled]');
  if (flags.status !== undefined && !STATUSES.includes(flags.status)) throw new Error(`--status must be one of: ${STATUSES.join(', ')}, written as --status=scheduled.`);
  if (!hasRecipe(cwd, recipe)) throw new Error(`There is no recipe ${recipe} in output/ to list posts for.`);
  const all = recipePosts(cwd, recipe);
  const shown = all.filter((p) => flags.status === undefined || p.status === flags.status);
  const posts = shown.map(({ dir, number, ...p }) => ({
    postId: p.postId, output: p.output, version: p.version, target: p.target, network: p.network, type: p.type, channelId: p.channelId,
    status: p.status, scheduledAt: p.scheduledAt ?? null, file: p.file, notes: p.notes ?? null,
  }));
  const counts = STATUSES.map((s) => [s, posts.filter((p) => p.status === s).length]).filter(([, n]) => n);
  const summary = !all.length ? `Nothing has been posted for ${recipe} yet.`
    : !posts.length ? `No ${flags.status} posts for ${recipe} (${all.length} recorded in all).`
      : `${posts.length} post${posts.length === 1 ? '' : 's'} for ${recipe}: ${counts.map(([s, n]) => `${n} ${s}`).join(', ')}.`;
  out({ step: 'list', recipe, summary, posts });
  return 0;
}
