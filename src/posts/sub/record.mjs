// cirg posts record <recipe> --target=<id> --post-id=<Buffer post ID> --channel=<channel ID>
//   [--status=draft|scheduled|sent|error] [--version=N] [--file=reel.mp4] [--via=buffer|youtube-studio]
//   [--scheduled-at=<ISO time>] [--notes="plain sentence"]
// Writes (or updates, by post ID) one entry in buffer.json in the version's folder. Run it right after Buffer created the post.
// --via=youtube-studio notes a full video the editor uploaded by hand (Buffer could not take it): there is no Buffer post, so
// --post-id (the video's address, if the editor has it) and --channel are optional, and the status is sent unless given.
import { findOutput } from '../outputs.mjs';
import { loadTargets } from '../registry.mjs';
import { saveRecord, STATUSES, VIA } from '../record.mjs';
import { out } from '../print.mjs';

const text = (flags, name) => {
  const v = flags[name];
  if (v === undefined) return undefined;
  if (typeof v !== 'string' || !v.trim()) throw new Error(`--${name} needs a value, written as --${name}=<value> (put -- before the flags: npm run cirg:posts -- record ...)`);
  return v.trim();
};

export default async function record({ args, flags = {}, cwd, now = new Date() }) {
  const recipe = args[0];
  if (!recipe) throw new Error('Usage: cirg posts record <recipe> --target=<id> --post-id=<id> --channel=<id> [--status=draft] [--version=N] [--file=<name>] [--via=buffer] [--scheduled-at=<time>] [--notes=<text>]');
  const targets = await loadTargets();
  const targetId = text(flags, 'target');
  const target = targets.find((t) => t.id === targetId);
  if (!target) throw new Error(`--target must be one of: ${targets.map((t) => t.id).join(', ')}.`);
  const via = text(flags, 'via') ?? 'buffer';
  if (!VIA.includes(via)) throw new Error(`--via must be one of: ${VIA.join(', ')}.`);
  const studio = via === 'youtube-studio';
  if (studio && target.network !== 'youtube') throw new Error('--via=youtube-studio is only for a YouTube post, the full video.');
  const postId = text(flags, 'post-id') ?? (studio ? `youtube-studio-${now.toISOString()}` : undefined);
  if (!postId) throw new Error('--post-id is missing: the post ID Buffer returned, written as --post-id=<id>.');
  const channelId = text(flags, 'channel') ?? (studio ? null : undefined);
  if (channelId === undefined) throw new Error('--channel is missing: the Buffer channel ID, written as --channel=<id>.');
  const status = text(flags, 'status') ?? (studio ? 'sent' : 'draft');
  if (!STATUSES.includes(status)) throw new Error(`--status must be one of: ${STATUSES.join(', ')}.`);
  const version = text(flags, 'version');
  if (version !== undefined && !/^\d+$/.test(version)) throw new Error('--version is the version number, like --version=2.');

  const output = findOutput(cwd, recipe, target.output, version);
  if (!output) throw new Error(`There is no finished ${target.output} for ${recipe} to record a post on.`);
  const entry = saveRecord(output.dir, {
    postId, target: target.id, channelId, network: target.network, type: target.type, status,
    scheduledAt: text(flags, 'scheduled-at') ?? null, via, file: text(flags, 'file') ?? output.name, notes: text(flags, 'notes') ?? null,
    createdAt: now.toISOString(),
  });
  out({ step: 'recorded', recipe, version: output.version, file: `${output.rel.replace(/[^/]+$/, '')}buffer.json`, recorded: entry });
  return 0;
}
