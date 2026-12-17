// cirg posts plan <recipe> [--outputs=reel,story] [--versions=reel:2] [--found=<file>] [--captions=<file>]
// Without --found: names the versions it would post and what the agent must read from Buffer (exit 5, nothing decided).
// With --found: checks every value and prints the exact draft posts to create. Exit 1 when something must be fixed first
// (see "refused"); exit 4 when a version would go again to a channel it already went to (see "needsYes": warn the editor, and run again
// with --again=<target> only on their yes); nothing is created until a run exits 0. Never prints a post that would go out at once.
import path from 'node:path';
import { OUTPUTS, findOutput } from '../outputs.mjs';
import { NEEDS, FORMAT, readFound } from '../found.mjs';
import { readCaptions, captionsFile } from '../captions.mjs';
import { loadTargets, loadAll } from '../registry.mjs';
import { earlierPosts, parseAgain, duplicate } from '../duplicates.mjs';

const out = (o) => console.log(JSON.stringify(o, null, 2));
const unix = (p) => p.split(path.sep).join('/');
export const foundFile = (recipe) => unix(path.join('projects', recipe, 'posts', 'buffer-found.json'));

function parseVersions(flag) {
  if (flag === undefined) return {};
  if (typeof flag !== 'string') throw new Error('--versions needs the versions, written as --versions=reel:2,story:1');
  return Object.fromEntries(flag.split(',').filter(Boolean).map((p) => {
    const [id, n] = p.split(':');
    if (!OUTPUTS[id] || !/^\d+$/.test(n ?? '')) throw new Error(`"${p}" is not an output and a version number like reel:2. Outputs: ${Object.keys(OUTPUTS).join(', ')}.`);
    return [id, Number(n)];
  }));
}

// Everything the draft posts must never contain: a post that goes out at once or is anything but a draft.
function assertDraft(target, createPost) {
  if (createPost.saveToDraft !== true || 'mode' in createPost || 'shareNow' in createPost) throw new Error(`Internal error: target ${target.id} did not make a draft. Nothing was printed.`);
}

export default async function plan({ args, flags = {}, cwd, now = new Date(), limits = {}, fetchFn }) {
  const recipe = args[0];
  if (!recipe) throw new Error('Usage: cirg posts plan <recipe> [--outputs=reel] [--versions=reel:2] [--found=<file>] [--captions=<file>]');
  const targets = await loadTargets();
  const withTargets = Object.keys(OUTPUTS).filter((id) => targets.some((t) => t.output === id));

  let ids = withTargets;
  if (flags.outputs !== undefined) {
    if (typeof flags.outputs !== 'string') throw new Error('--outputs needs the outputs, written as --outputs=reel,story');
    ids = flags.outputs.split(',').map((s) => s.trim()).filter(Boolean);
    for (const id of ids) {
      if (!OUTPUTS[id]) throw new Error(`"${id}" is not an output. Outputs: ${Object.keys(OUTPUTS).join(', ')}.`);
      if (!withTargets.includes(id)) throw new Error(`Posting the ${OUTPUTS[id].label} is not available yet.`);
    }
  }
  const wanted = parseVersions(flags.versions);
  const chosen = [];
  for (const id of ids) {
    const output = findOutput(cwd, recipe, id, wanted[id]);
    if (output) chosen.push({ output, targets: targets.filter((t) => t.output === id) });
    else if (flags.outputs !== undefined) throw new Error(`There is no finished ${OUTPUTS[id].label} for ${recipe} (looked in output/${recipe}/${OUTPUTS[id].folder}/${id}/).`);
  }
  if (!chosen.length) throw new Error(`There is no finished ${ids.map((id) => OUTPUTS[id].label).join(' or ')} for ${recipe} to post (looked in output/${recipe}/). Make it with its skill first.`);

  // First run: nothing decided; say what to read and where to save it.
  if (flags.found === undefined) {
    const needs = Object.keys(NEEDS).filter((n) => chosen.some((c) => c.targets.some((t) => t.needs.includes(n))));
    out({
      via: 'buffer-mcp',
      step: 'read',
      recipe,
      versions: chosen.map(({ output, targets: ts }) => ({ output: output.id, version: output.version, file: output.rel, newest: wanted[output.id] === undefined, targets: ts.map((t) => t.id) })),
      read: needs.map((n) => NEEDS[n]),
      foundFile: foundFile(recipe),
      captionsFile: unix(captionsFile(recipe)),
      format: Object.fromEntries(Object.entries(FORMAT).filter(([k]) => needs.includes(k === 'pinterestBoards' ? 'boards' : k))),
      next: `Save what you read to the found file, then run: npm run cirg:posts -- plan ${recipe} --found=${foundFile(recipe)} (the approved captions go in ${unix(captionsFile(recipe))})`,
    });
    return 5;
  }

  const found = readFound(cwd, flags.found);
  const noCaptions = chosen.every((c) => c.targets.every((t) => t.needsCaptions === false));
  const captions = readCaptions(cwd, recipe, flags.captions, { optional: noCaptions });
  const steps = await loadAll('prepare');
  const again = parseAgain(flags.again, targets);
  const posts = []; const skipped = []; const refused = []; const needsYes = [];
  for (const { output, targets: ts } of chosen) {
    const state = { cwd, recipe, output, file: output.file, rel: output.rel, name: output.name, bytes: output.bytes, notes: [], limits };
    let stop;
    for (const step of steps) { stop = await step(state); if (stop?.refuse) break; }
    for (const t of ts) {
      if (stop?.refuse) { refused.push({ target: t.id, output: output.id, reason: stop.refuse }); continue; }
      const r = await t.build({ output, found, captions: captions[t.id], upload: state, now, recipe, cwd, fetchFn, foundFile: flags.found });
      if (r.refuse) refused.push({ target: t.id, output: output.id, reason: r.refuse });
      else if (r.skip) skipped.push({ target: t.id, output: output.id, note: r.skip });
      else if (!again.includes(t.id) && earlierPosts(output, t.id, r.post.channelId).length) needsYes.push(duplicate({ output, target: t, post: r.post, earlier: earlierPosts(output, t.id, r.post.channelId) }));
      else {
        assertDraft(t, r.post.createPost);
        posts.push({
          target: t.id, output: output.id, version: output.version, network: t.network, type: t.type,
          channelId: r.post.channelId, channelName: r.post.channelName,
          upload: { file: state.rel, name: state.name, bytes: state.bytes },
          createPost: r.post.createPost,
          summary: r.post.summary,
          record: `npm run cirg:posts -- record ${recipe} --target=${t.id} --version=${output.number} --channel=${r.post.channelId} --file=${state.name} --post-id=<the post ID Buffer returned> --status=draft`,
          ...(state.notes.length ? { notes: state.notes } : {}),
          ...(again.includes(t.id) ? { again: earlierPosts(output, t.id, r.post.channelId).map(({ postId, status, scheduledAt }) => ({ postId, status, scheduledAt })) } : {}),
        });
      }
    }
  }
  out({ step: 'post', recipe, posts, skipped, refused, needsYes });
  return refused.length ? 1 : needsYes.length ? 4 : 0;
}
