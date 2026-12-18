// cirg assistant progress <recipe> [--found=<file>]
// Where a recipe is in the recipe workflow and what comes next (ADR 0032). Reads the work folder, checks the site for the live
// article (public API, no sign-in) and, from a found file the agent saved after reading Buffer, which posts carry the article's link.
// Writes nothing: no file, no log row. Never calls Buffer.
import fs from 'node:fs';
import path from 'node:path';
import { readSteps } from '../workflow.mjs';
import { articleSlug, findLiveArticle } from '../../posts/live-article.mjs';
import { out } from '../../posts/print.mjs';
import { readJsonFile } from '../../json.mjs';
import { projectPath, unix } from '../../paths.mjs';

/** Where the agent saves what it read from Buffer for this question (the insights scratch area, ADR 0032). */
export const PROGRESS_FOUND = unix(projectPath('insights', 'progress-found.json'));

const known = (cwd, recipe) => ['footage', 'projects', 'output'].some((d) => fs.existsSync(path.join(cwd, d, recipe)));

/** True when the post text holds the article's link (the same address, not a longer one such as <slug>-2). */
const hasLink = (text, url) => new RegExp(`${url.replace(/\/+$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9-])`, 'i').test(String(text ?? ''));

function buffer(cwd, flags, article) {
  if (flags.found === undefined) {
    return { read: false, note: `Buffer was not read. To see what Buffer shows posted for the article's link, read the posts with your Buffer tools, save them as { "posts": [ { "id", "service", "status", "dueAt" or "sentAt", "text" } ] } in a found file (${PROGRESS_FOUND}), and run this again with --found=<file>.` };
  }
  if (typeof flags.found !== 'string') throw new Error(`--found needs the path of the found file, written as --found=${PROGRESS_FOUND} (put -- before the flags: npm run cirg:assistant -- progress <recipe> --found=<file>)`);
  const file = path.resolve(cwd, flags.found);
  if (!fs.existsSync(file)) throw new Error(`The found file ${flags.found} does not exist. Read Buffer with your Buffer tools and save the posts there first.`);
  let found;
  try { found = readJsonFile(file); } catch { throw new Error(`The found file ${flags.found} is not valid JSON.`); }
  if (!Array.isArray(found?.posts)) throw new Error(`The found file ${flags.found} has no "posts" list. Save the posts you read from Buffer as "posts".`);
  if (!article.url) return { read: true, posts: [], note: 'The article is not live (or the site could not be asked), so there is no link to look for in the posts.' };
  const posts = found.posts.filter((p) => hasLink(p?.text, article.url)).map((p) => ({
    id: p.id, service: p.service ?? null, status: p.status ?? null, when: p.sentAt ?? p.dueAt ?? null,
  }));
  return { read: true, link: article.url, posts };
}

export default async function progress({ args, flags = {}, cwd, fetchFn = fetch }) {
  const recipe = args[0];
  if (!recipe) throw new Error('Usage: cirg assistant progress <recipe> [--found=<file>]');
  if (!known(cwd, recipe)) throw new Error(`There is no recipe ${recipe} in footage/, projects/ or output/. Check the folder name (the focus keyword, like air-fryer-garlic-bread).`);
  const { steps, next } = readSteps(cwd, recipe);
  const live = await findLiveArticle({ slug: articleSlug(cwd, recipe), fetchFn });
  const article = live.url ? { live: true, url: live.url } : live;
  const buf = buffer(cwd, flags, { url: live.url });

  const done = steps.filter((s) => s.status === 'done').length;
  const parts = [next ? `${recipe}: next is step ${next.n}, ${next.name.toLowerCase()}, with ${next.skill}.` : `${recipe}: every step the skills do is done.`];
  parts.push(article.live ? `The article is live: ${article.url}.` : article.live === false ? 'The article is not live yet.' : `Could not check whether the article is live (${article.error}).`);
  if (buf.read && buf.posts.length) parts.push(`Buffer shows ${buf.posts.length} post${buf.posts.length === 1 ? '' : 's'} with the article's link.`);
  else if (buf.read && article.live) parts.push('Buffer shows no posts with the article\'s link.');
  if (next && next.n === 6 && article.live === false) parts.push('The Pinterest pin waits until the article is live.');
  out({ step: 'progress', recipe, summary: parts.join(' '), done, steps, next, article, buffer: buf });
  return 0;
}
