// The recipe workflow's eight steps (ADR 0032) and how each one's status is read from the editor's work folder.
// Status is one of: done | not started | by hand | not tracked. Nothing here writes anything.
import fs from 'node:fs';
import path from 'node:path';
import { ROLE_NAMES } from '../images/roles.mjs';
import { OUTPUTS } from '../posts/outputs.mjs';
import { recipePosts } from '../posts/history.mjs';
import { draftFile, logFile, outputPath, versions } from '../paths.mjs';
import { readRecord } from '../wp/record.mjs';

export const SKILL = {
  draft: 'cirg-create-recipe-draft', images: 'cirg-image-edit', post: 'cirg-schedule-posts',
  short: 'cirg-create-short-videos', full: 'cirg-create-full-videos',
};

const imageOutputs = ['pinterest', 'instagram-post'];
const shortOutputs = ['reel', 'story'];

const madeOutput = (cwd, recipe, id) => versions(path.join(cwd, outputPath(recipe, OUTPUTS[id].folder, id))).length > 0;
const rolesMade = (cwd, recipe) => ROLE_NAMES.filter((r) => versions(path.join(cwd, outputPath(recipe, 'images', r))).length > 0);

/** A recipe's draft: the draft file, or a row in the draft log that points into the recipe's folder. */
function draftState(cwd, recipe) {
  if (fs.existsSync(path.join(cwd, draftFile(recipe)))) return 'the draft file is saved';
  try {
    const rows = fs.readFileSync(logFile(cwd, 'draft-recipe'), 'utf8').split(/\r?\n/);
    if (rows.some((l) => l.startsWith('|') && l.replace(/\\/g, '/').includes(`/${recipe}/`))) return 'the draft log has a row for it';
  } catch { /* no log yet */ }
  return null;
}

/** Step 5 is done once the record says images were set (ADR 0038); until then the editor may add them by hand, so it blocks nothing. */
function articleImages(cwd, recipe) {
  const sent = readRecord(cwd, recipe)?.sent;
  if (!sent) return { status: 'by hand', detail: 'no images set in the draft by the image step; they can also be added by hand' };
  const empty = sent.empty ?? [];
  return { status: 'done', detail: empty.length ? `images set in the draft; photo spots still empty: ${empty.join(', ')}` : 'images set in the draft' };
}

/** A post counts as posted once it is scheduled or sent; a bare draft in Buffer still waits for scheduling. */
const isPosted = (p) => p.status === 'scheduled' || p.status === 'sent';
const stateOf = (p) => (p.status === 'scheduled' ? `scheduled${p.scheduledAt ? ` for ${p.scheduledAt}` : ''}` : p.status === 'sent' ? 'sent' : 'waiting as a draft');

/** For a list of outputs: whether each was made, its posts that did not end in an error, and whether each is posted (not a bare draft). */
function postsOf(cwd, recipe, ids, recorded) {
  const rows = ids.map((id) => {
    const posts = recorded.filter((p) => p.output === id && p.status !== 'error');
    return { id, label: OUTPUTS[id].label, made: madeOutput(cwd, recipe, id), posts, posted: posts.some(isPosted) };
  });
  const lines = rows.map((r) => (r.posts.length
    ? `${r.label}: ${r.posts.map((p) => `${p.network ?? 'post'} ${stateOf(p)}`).join(', ')}`
    : `${r.label}: ${r.made ? 'not posted' : 'not made'}`)).join('; ');
  const count = rows.filter((r) => r.posted).length;
  const done = count === rows.length;
  return { rows, done, detail: done ? lines : `${count} of ${rows.length} posted; ${lines}` };
}

/**
 * -> { steps: [{ n, name, status, detail, skill }], next: { n, name, skill, say } | null }
 * `skill` on a step is the skill that does it (null for steps no skill does or tracks).
 */
export function readSteps(cwd, recipe) {
  const recorded = recipePosts(cwd, recipe);
  const draft = draftState(cwd, recipe);
  const made = rolesMade(cwd, recipe);
  const imagesDone = made.length === ROLE_NAMES.length;
  const imagePosts = postsOf(cwd, recipe, imageOutputs, recorded);
  const shortPosts = postsOf(cwd, recipe, shortOutputs, recorded);
  const fullPosts = postsOf(cwd, recipe, ['full'], recorded);
  const flag = (b) => (b ? 'done' : 'not started');

  const steps = [
    { n: 1, name: 'Keyword research', status: 'not tracked', detail: 'its status lives in Notion', skill: 'cirg-keyword-research' },
    { n: 2, name: 'The final recipe, cooked and tested', status: 'by hand', detail: 'the team cooks and tests it', skill: null },
    { n: 3, name: 'The article draft', status: flag(draft), detail: draft ?? 'no draft yet', skill: SKILL.draft },
    { n: 4, name: 'Edit the images', status: flag(imagesDone), detail: imagesDone ? `all ${ROLE_NAMES.length} images made` : `${made.length} of ${ROLE_NAMES.length} images made`, skill: SKILL.images },
    { n: 5, name: 'Put the images into the draft', ...articleImages(cwd, recipe), skill: SKILL.images },
    { n: 6, name: 'Post the images', status: flag(imagePosts.done), detail: imagePosts.detail, skill: SKILL.post },
    { n: 7, name: 'Short video, then post it', status: flag(shortPosts.done), detail: shortPosts.detail, skill: SKILL.short },
    { n: 8, name: 'Full video, then post it', status: flag(fullPosts.done), detail: fullPosts.detail, skill: SKILL.full },
  ];

  const todo = steps.find((s) => s.status === 'not started');
  let next = null;
  if (todo) {
    // A made video waits for posting; a video not made yet waits for its video skill. Posting is one skill for every step.
    const videoStep = { 7: shortPosts, 8: fullPosts }[todo.n];
    const skill = todo.n === 6 ? SKILL.post : videoStep ? (videoStep.rows.every((r) => r.made || r.posts.length) ? SKILL.post : todo.skill) : todo.skill;
    const posting = skill === SKILL.post && todo.n > 6;
    next = { n: todo.n, name: todo.name, skill, say: `Say yes and I will use ${skill} for step ${todo.n} (${todo.name.toLowerCase()}${posting ? ', posting it' : ''}).` };
  }
  return { steps, next };
}
