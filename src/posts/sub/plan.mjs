// cirg posts plan <recipe> [--outputs=reel,story] [--versions=reel:2] [--found=<file>] [--captions=<file>] [--again=<target>]
// Without --found: names the versions it would post and what the agent must read from Buffer (exit 5, nothing decided).
// With --found: checks every value and prints the exact draft posts to create. Exit 1 when something must be fixed first
// (see "refused"); exit 4 when a version would go again to a channel it already went to (see "needsYes": warn the editor, and run again
// with --again=<target> only on their yes); nothing is created until a run exits 0. Never prints a post that would go out at once.
// An output's upload steps (the copy of a big video) run only when one of its targets has a post to print.
import { OUTPUTS, findOutput } from '../outputs.mjs';
import { NEEDS, foundFile, readFor, readFound } from '../found.mjs';
import { readCaptions, captionsFile } from '../captions.mjs';
import { loadTargets, loadAll } from '../registry.mjs';
import { earlierPosts, parseAgain, duplicate } from '../duplicates.mjs';
import { unix } from '../../paths.mjs';
import { out } from '../print.mjs';

const USAGE = 'Usage: cirg posts plan <recipe> [--outputs=reel] [--versions=reel:2] [--found=<file>] [--captions=<file>] [--again=<target>]';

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

/** The ids of the outputs this run is about: the ones --outputs names, else every output that has a target. */
function selectOutputs(flags, targets) {
  const withTargets = Object.keys(OUTPUTS).filter((id) => targets.some((t) => t.output === id));
  if (flags.outputs === undefined) return withTargets;
  if (typeof flags.outputs !== 'string') throw new Error('--outputs needs the outputs, written as --outputs=reel,story');
  const ids = flags.outputs.split(',').map((s) => s.trim()).filter(Boolean);
  for (const id of ids) {
    if (!OUTPUTS[id]) throw new Error(`"${id}" is not an output. Outputs: ${Object.keys(OUTPUTS).join(', ')}.`);
    if (!withTargets.includes(id)) throw new Error(`Posting the ${OUTPUTS[id].label} is not available yet.`);
  }
  return ids;
}

/** The version to post of each selected output that has one, with its targets: [{ output, targets }]. */
function chooseVersions({ cwd, recipe, ids, targets, flags, wanted }) {
  const chosen = [];
  for (const id of ids) {
    const output = findOutput(cwd, recipe, id, wanted[id]);
    if (output) chosen.push({ output, targets: targets.filter((t) => t.output === id) });
    else if (flags.outputs !== undefined) throw new Error(`There is no finished ${OUTPUTS[id].label} for ${recipe} (looked in output/${recipe}/${OUTPUTS[id].folder}/${id}/).`);
  }
  if (!chosen.length) throw new Error(`There is no finished ${ids.map((id) => OUTPUTS[id].label).join(' or ')} for ${recipe} to post (looked in output/${recipe}/). Make it with its skill first.`);
  return chosen;
}

/** The first run: names the versions and what the agent must read from Buffer. Exit 5, nothing decided. */
function askToRead({ recipe, chosen, wanted }) {
  const needs = Object.keys(NEEDS).filter((n) => chosen.some((c) => c.targets.some((t) => t.needs.includes(n))));
  out({
    via: 'buffer-mcp',
    step: 'read',
    recipe,
    versions: chosen.map(({ output, targets: ts }) => ({ output: output.id, version: output.version, file: output.rel, newest: wanted[output.id] === undefined, targets: ts.map((t) => t.id) })),
    ...readFor(needs),
    foundFile: foundFile(recipe),
    captionsFile: unix(captionsFile(recipe)),
    next: `Save what you read to the found file, then run: npm run cirg:posts -- plan ${recipe} --found=${foundFile(recipe)} (the approved captions go in ${unix(captionsFile(recipe))})`,
  });
  return 5;
}

/** Runs the steps in order on the state; the first { refuse } stops them and is returned. */
async function runSteps(steps, state) {
  for (const step of steps) {
    const stop = await step(state);
    if (stop?.refuse) return stop;
  }
  return null;
}

/** What one target made: { target, post, again } | { target, skip } | { target, refuse } | { target, needsYes }. */
async function decide(t, { output, again, found, captions, state, ...context }) {
  const r = await t.build({ output, found, captions: captions[t.id], upload: state, ...context });
  if (r.refuse) return { target: t, refuse: r.refuse };
  if (r.skip) return { target: t, skip: r.skip };
  const earlier = earlierPosts(output, t.id, r.post.channelId);
  const yes = again.includes(t.id);
  if (earlier.length && !yes) return { target: t, needsYes: duplicate({ output, target: t, post: r.post, earlier }) };
  assertDraft(t, r.post.createPost);
  return { target: t, post: r.post, again: yes ? earlier : null };
}

/** The post as the agent receives it, with the file to send as the upload steps left it. */
function printed({ target: t, post, again }, { recipe, output, state }) {
  return {
    target: t.id, output: output.id, version: output.version, network: t.network, type: t.type,
    channelId: post.channelId, channelName: post.channelName,
    upload: { file: state.rel, name: state.name, bytes: state.bytes },
    createPost: post.createPost,
    summary: post.summary,
    record: `npm run cirg:posts -- record ${recipe} --target=${t.id} --version=${output.number} --channel=${post.channelId} --file=${state.name} --post-id=<the post ID Buffer returned> --status=draft`,
    ...(state.notes.length ? { notes: state.notes } : {}),
    ...(again ? { again: again.map(({ postId, status, scheduledAt }) => ({ postId, status, scheduledAt })) } : {}),
  };
}

/** Every target of one output: what each made, with the upload steps run once, and only when a post is going to be printed. */
async function planOutput({ output, targets: ts }, { cwd, recipe, limits, prepare, upload, ...run }) {
  const state = { cwd, recipe, output, file: output.file, rel: output.rel, name: output.name, bytes: output.bytes, notes: [], limits };
  const early = await runSteps(prepare, state);
  let results = [];
  for (const t of ts) results.push(early ? { target: t, refuse: early.refuse } : await decide(t, { ...run, cwd, recipe, output, state }));
  if (results.some((r) => r.post)) {
    const stop = await runSteps(upload, state);
    if (stop) results = results.map((r) => (r.post ? { target: r.target, refuse: stop.refuse } : r));
  }
  return { output, state, results };
}

export default async function plan({ args, flags = {}, cwd, now = new Date(), limits = {}, fetchFn }) {
  const recipe = args[0];
  if (!recipe) throw new Error(USAGE);
  const targets = await loadTargets();
  const wanted = parseVersions(flags.versions);
  const chosen = chooseVersions({ cwd, recipe, ids: selectOutputs(flags, targets), targets, flags, wanted });
  if (flags.found === undefined) return askToRead({ recipe, chosen, wanted });

  const found = readFound(cwd, flags.found);
  const noCaptions = chosen.every((c) => c.targets.every((t) => t.needsCaptions === false));
  const run = {
    cwd, recipe, found, now, limits, fetchFn, foundFile: flags.found,
    captions: readCaptions(cwd, recipe, flags.captions, { optional: noCaptions }),
    again: parseAgain(flags.again, targets),
    prepare: await loadAll('prepare'),
    upload: await loadAll('upload'),
  };
  const posts = []; const skipped = []; const refused = []; const needsYes = [];
  for (const item of chosen) {
    const { output, state, results } = await planOutput(item, run);
    for (const r of results) {
      if (r.refuse) refused.push({ target: r.target.id, output: output.id, reason: r.refuse });
      else if (r.skip) skipped.push({ target: r.target.id, output: output.id, note: r.skip });
      else if (r.needsYes) needsYes.push(r.needsYes);
      else posts.push(printed(r, { recipe, output, state }));
    }
  }
  out({ step: 'post', recipe, posts, skipped, refused, needsYes });
  return refused.length ? 1 : needsYes.length ? 4 : 0;
}
