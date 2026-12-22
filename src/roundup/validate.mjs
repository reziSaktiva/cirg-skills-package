// The roundup article file, projects/<roundup>/draft/roundup.json: the single source the approval, the result file and the
// WordPress draft are made from. The List's entries are `items`; `content` is the post around it, with [[RECIPE_LIST]].
import fs from 'node:fs';
import path from 'node:path';

import { FRONT_URL } from '../references/fetch.mjs';
import { str, checkContent, checkTerms, checkSeo } from '../wp/validate.mjs';
import { siteReader, slugOf, cardIds } from './site.mjs';

export const LIST_TOKEN = '[[RECIPE_LIST]]';

// "1.5 lb" is one sentence: only a mark followed by a space or the end closes one.
const sentences = (s) => s.trim().split(/(?<=[.!?])\s+/).filter(Boolean).length;
const plain = (html) => html.replace(/<[^>]*>/g, ' ');

function checkShape(content, errors) {
  const [before, after = ''] = content.split(LIST_TOKEN);
  const headings = (part) => [...part.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi)].map((m) => plain(m[1]).trim());
  if (!headings(before).some((h) => /why you.ll love/i.test(h))) errors.push('content needs a "Why you\'ll love" heading before [[RECIPE_LIST]].');
  if (!headings(after).some((h) => /\btips\b/i.test(h))) errors.push('content needs a Tips heading after [[RECIPE_LIST]].');
  if (!headings(after).some((h) => /^more\b/i.test(h))) errors.push('content needs a "More ..." heading with links to more roundups after [[RECIPE_LIST]].');
  let questions = 0;
  try { questions = JSON.parse(after.match(/<!-- wp:yoast\/faq-block (\{.*\}) -->/)[1]).questions.length; } catch { /* no readable FAQ block */ }
  if (questions < 4 || questions > 5) errors.push(`content needs a Yoast FAQ block with 4 to 5 questions after [[RECIPE_LIST]] (found ${questions}).`);
}

// Why a photo file the editor supplied cannot be used. Only files inside the work folder are ever uploaded.
function photoProblem(cwd, file) {
  let real;
  try { real = fs.realpathSync(path.resolve(cwd, file)); } catch { return `was not found: ${file}`; }
  const rel = path.relative(fs.realpathSync(cwd), real);
  return rel.startsWith('..') || path.isAbsolute(rel) ? `must be a file inside the work folder: ${file}` : null;
}

// Each of our entries must name a recipe card of its own post: a wrong ID puts another recipe on the List. Reads the site.
export async function checkRecipeIds(items, { fetchFn = fetch } = {}) {
  const get = siteReader(fetchFn);
  const errors = [];
  for (const [i, it] of (Array.isArray(items) ? items : []).entries()) {
    if (it?.source !== 'internal' || !Number.isInteger(it.recipeId) || !str(it.link)) continue;
    const { slug } = slugOf(it.link);
    if (slug === undefined) continue; // not our link: validateRoundup says so
    const [post] = slug ? await get(`posts?slug=${encodeURIComponent(slug)}&_fields=content`) : [];
    if (!post || !cardIds(post).includes(it.recipeId)) errors.push(`items[${i}].recipeId ${it.recipeId} is not the recipe of ${it.link}: use the number cirg roundup gives for that link.`);
  }
  return errors;
}

function checkItems(items, { linkIndex, cwd }, errors, warnings) {
  if (!Array.isArray(items) || !items.length) return errors.push('items needs at least one recipe.');
  const seen = new Set();
  items.forEach((it, i) => {
    const at = `items[${i}]`;
    for (const k of ['name', 'link']) if (!str(it?.[k])) errors.push(`${at}.${k} is required.`);
    const summary = String(it?.summary ?? '');
    const n = summary.trim() ? sentences(summary) : 0;
    if (n < 2 || n > 3 || /<[a-z]/i.test(summary)) errors.push(`${at}.summary must be 2 to 3 sentences of plain text.`);
    const ours = String(it?.link ?? '').startsWith(`${FRONT_URL}/`);
    const onOurSite = /^https?:\/\/([\w-]+\.)?cookitrealgood\.com([/?#:]|$)/i.test(String(it?.link ?? ''));
    if (it?.source === 'internal') {
      if (!Number.isInteger(it.recipeId) || it.recipeId < 1) errors.push(`${at}.recipeId is required: the number cirg roundup gives for the recipe.`);
      if (str(it.link) && (!ours || (linkIndex && !linkIndex.has(it.link)))) errors.push(`${at}.link is not in the link index: ${it.link}`);
      if (!str(it.image)) warnings.push(`${at} has no photo: tell the editor to add one.`);
      else if (!/^https?:\/\//i.test(it.image)) errors.push(`${at}.image must be the recipe's own photo link, as cirg roundup read gives it.`);
    } else if (it?.source === 'external') {
      if (it.recipeId !== undefined) errors.push(`${at} is another site's recipe: it has no recipeId.`);
      if (str(it.link) && (onOurSite || !/^https?:\/\//i.test(it.link))) errors.push(`${at}.link must be the other site's full link.`);
      if (!str(it.credit)) errors.push(`${at}.credit is required: the other site's name.`);
      // Never the other site's own photo: only a file the editor supplied.
      if (str(it.image)) {
        if (/^([a-z]{2,}:|\/\/)/i.test(it.image)) errors.push(`${at}.image must be a photo file the editor supplied, not a link.`);
        else {
          const why = cwd && photoProblem(cwd, it.image);
          if (why) errors.push(`${at}.image ${why}`);
        }
      }
    } else errors.push(`${at}.source must be "internal" or "external".`);
    const key = it?.recipeId ?? it?.link;
    if (key && seen.has(key)) errors.push(`${at} is on the list twice.`);
    seen.add(key);
  });
  const others = items.filter((it) => it?.source === 'external').length;
  if (others && others * 2 >= items.length) errors.push('Cook It Real Good recipes must stay the majority of the list.');
  if (items.length < 5) warnings.push(`The list has ${items.length}: fewer than 5 recipes.`);
}

// Returns {errors, warnings}, like validateDraft for a recipe post.
export function validateRoundup(d, { linkIndex = null, tagIndex = null, cwd = null } = {}) {
  const errors = [];
  const warnings = [];
  if (!d || typeof d !== 'object') return { errors: ['The article file is not a JSON object.'], warnings };

  if (!str(d.title)) errors.push('title is required.');
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.slug ?? '')) errors.push('slug is required: lowercase words joined by hyphens.');
  checkTerms(d, tagIndex, errors);
  for (const c of ['Recipes', 'Recipe Roundups']) if (!d.categories?.includes?.(c)) errors.push(`categories must include "${c}".`);
  if (!d.seo || typeof d.seo !== 'object') errors.push('seo is required.');
  else checkSeo(d, errors, warnings);

  checkContent(d.content, LIST_TOKEN, linkIndex, errors);
  if (str(d.content)) checkShape(d.content, errors);
  checkItems(d.items, { linkIndex, cwd }, errors, warnings);
  const count = Number(String(d.title ?? '').match(/^\s*(\d+)\b/)?.[1]);
  if (count && Array.isArray(d.items) && d.items.length && count !== d.items.length) errors.push(`The title says ${count} but the list has ${d.items.length}.`);

  if (!['editor', 'written'].includes(d.story_source)) errors.push('story_source must be "editor" or "written".');
  if (d.story_source === 'written' && !d.please_check?.some?.((x) => /story/i.test(x))) errors.push('The story was written for the editor: flag the story under Please check (please_check).');
  return { errors, warnings };
}
