// The preview of a recipe article with its images (ADR 0038): the post's current content on WordPress, the placement plan
// (projects/<recipe>/draft/placement.json, the agent edits it to move, swap or remove a photo) and a local page. Nothing is
// written to the site.
import fs from 'node:fs';
import path from 'node:path';

import { draftFile, placementFile, previewPageFile, previewSnapshotFile, unix } from '../paths.mjs';
import { articleSlug } from '../posts/live-article.mjs';
import { readRecord, writeRecord } from '../wp/record.mjs';
import { EVERY_STATUS, editLink, restClient } from '../wp/rest.mjs';
import { findImageBlock, findSpots } from '../wp/spots.mjs';
import { PURPOSE_NAMES, ROLE_NAMES } from './roles.mjs';
import { prepareSteps, stepPhotoName, stepSpots } from './steps.mjs';

const FEATURED_PLACE = 'Featured image and recipe card photo';
const CARD_PLACE = 'Recipe card photo';
const ARTICLE_IMAGES = ['featured', 'instagram-post', 'ingredient']; // the images that belong in an article
const INGREDIENTS = /ingredient|you.?ll need|you need/i;
const STATES = { publish: 'published', future: 'scheduled', pending: 'waiting for review', private: 'private', trash: 'in the trash' };

export const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const readJson = (file) => {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
};
const write = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};

export const refusal = (post) => new Error(`The post "${post.title.raw ?? post.title.rendered}" on the website is ${STATES[post.status] ?? post.status}, not a draft, so its images are not set from here.`);

// The post by its record, or the one the editor confirmed. With neither, the slug only finds candidates to confirm.
async function findPost(rest, { cwd, recipe, postId }) {
  const known = postId ?? readRecord(cwd, recipe)?.postId;
  if (known) {
    try {
      return { post: await rest(`posts/${known}?context=edit`) };
    } catch (e) {
      if (e.status !== 404 || postId) throw e;
    }
  }
  const slug = articleSlug(cwd, recipe);
  const found = await rest(`posts?slug=${encodeURIComponent(slug)}&status=${EVERY_STATUS}&context=edit&_fields=id,status,title`);
  const drafts = found.filter((p) => p.status === 'draft');
  if (drafts.length) return { answer: { status: 'confirm', posts: drafts.map((p) => ({ postId: p.id, title: p.title.raw ?? p.title.rendered, editUrl: editLink(p.id) })) } };
  if (found.length) throw refusal(found[0]);
  return { answer: { status: 'no-post', slug } };
}

// Where each image goes by default: the Instagram post at the top, the ingredient image in the ingredients section.
function defaultImages(spots) {
  const top = spots.find((s) => !s.heading);
  const ingredients = spots.find((s) => INGREDIENTS.test(s.heading));
  return spots.map((s) => (s === top ? [{ image: 'instagram-post' }] : s === ingredients ? [{ image: 'ingredient' }] : []));
}

// The plan as it is now: the editor's choices for the spots still in the article, defaults for new ones.
function currentPlan(old, spots, featuredAlt) {
  const kept = [...(old?.spots ?? [])];
  const defaults = defaultImages(spots);
  return {
    featured: old && 'featured' in old ? old.featured : { image: 'featured', alt: featuredAlt },
    spots: spots.map((s, i) => {
      const at = kept.findIndex((k) => k.what === s.what);
      const images = at === -1 ? defaults[i] : kept.splice(at, 1)[0].images ?? [];
      return { spot: i + 1, what: s.what, images };
    }),
  };
}

// Puts each figure where its placeholder shows in the rendered page. Spots come in the same order as in the stored content.
function fillRendered(html, spots, figures) {
  let n = 0;
  return html.replace(/<p\b[^>]*>(?:(?!<\/p>)[\s\S])*?\[IMAGE:[\s\S]*?<\/p>/g, () => {
    const i = n++;
    return figures[i] || `<p class="empty">Empty photo spot: ${escape(spots[i]?.what ?? '')}</p>`;
  });
}

function addCardPhoto(html, figure) {
  const card = /<div\b[^>]*\bwprm-recipe-container\b[^>]*>/.exec(html);
  if (!card) return `${html}\n<p>Recipe card photo:</p>\n${figure}`;
  const at = card.index + card[0].length;
  return `${html.slice(0, at)}\n${figure}${html.slice(at)}`;
}

export const goneWarning = (role) => `The ${PURPOSE_NAMES[role]} image in the article was removed or swapped on WordPress, so it is left alone.`;

const list = (title, names) => `<h3>${title}</h3>\n${names.length ? `<ul>\n${names.map((n) => `<li>${escape(n)}</li>`).join('\n')}\n</ul>` : '<p>None.</p>'}`;

const page = ({ title, featured, body, empty, unused, warnings }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="script-src 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Preview: ${escape(title)}</title>
<style>
body{font:18px/1.6 Georgia,serif;max-width:760px;margin:24px auto;padding:0 16px;color:#222}
img{max-width:100%;height:auto}
figure{margin:24px 0}
.empty,mark{background:#fff3b0;padding:8px}
aside{border-top:3px solid #222;margin-top:48px;font-family:sans-serif;font-size:16px}
</style>
</head>
<body>
<h1>${escape(title)}</h1>
${featured}
${body}
<aside>
${list('Photo spots still empty', empty)}
${list('Images not used', unused)}
${warnings.length ? list('To know', warnings) : ''}
</aside>
</body>
</html>
`;

export async function previewArticle({ cwd, recipe, postId, user, password, latest }) {
  const rest = restClient(user, password);
  const { post, answer } = await findPost(rest, { cwd, recipe, postId });
  if (answer) return answer;
  if (post.status !== 'draft') throw refusal(post);
  let record = readRecord(cwd, recipe);
  if (record?.postId !== post.id) {
    record = { postId: post.id, slug: post.slug, editUrl: editLink(post.id), places: {} };
    writeRecord(cwd, recipe, record);
  }

  const title = post.title.raw ?? post.title.rendered;
  const raw = post.content.raw;
  const spots = findSpots(raw);
  const featuredAlt = readJson(path.join(cwd, draftFile(recipe)))?.seo?.focus_keyphrase ?? spots.find((s) => !s.heading)?.alt ?? title;
  const planFile = path.join(cwd, placementFile(recipe));
  if (fs.existsSync(planFile) && !readJson(planFile)) throw new Error(`Cannot read ${unix(placementFile(recipe))} as JSON. Fix it, or delete it to start from the usual places.`);
  const plan = currentPlan(readJson(planFile), spots, featuredAlt);
  write(planFile, JSON.stringify(plan, null, 2));

  const pageFile = path.join(cwd, previewPageFile(recipe));
  const src = (file) => encodeURI(unix(path.relative(path.dirname(pageFile), file)));
  const figure = (url, alt) => `<figure><img src="${url}" alt="${escape(alt)}"></figure>`;
  const placed = [];
  const empty = [];
  const warnings = [];
  const placements = [];
  const used = new Set();
  const steps = await prepareSteps(cwd, recipe);
  warnings.push(...steps.warnings);
  const usedPhotos = new Set();
  const numbered = stepSpots(spots);

  // -> the newest version of one planned image, or null (and why, in the warnings).
  const resolve = (name) => {
    if (!ROLE_NAMES.includes(name)) throw new Error(`Unknown image "${name}" in ${unix(placementFile(recipe))}. Use one of: ${ARTICLE_IMAGES.join(', ')}.`);
    const file = latest(name);
    if (!file) {
      warnings.push(`The ${PURPOSE_NAMES[name]} image has not been made yet.`);
      return null;
    }
    used.add(name);
    return { role: name, file, version: Number(path.basename(path.dirname(file)).slice(2)) };
  };
  const place = (where, found, alt, at) => {
    placed.push({ place: where, image: PURPOSE_NAMES[found.role], version: found.version });
    placements.push({ ...at, role: found.role, version: found.version, file: unix(path.relative(cwd, found.file)), alt });
  };

  // A featured image the editor set or removed on WordPress stays so, unless the plan says to replace it.
  const ours = record.places?.featured;
  const replace = plan.featured?.replace;
  const own = post.featured_media && post.featured_media !== ours?.mediaId && !replace ? post.featured_media : null;
  const removed = !post.featured_media && ours && !replace;
  const found = plan.featured?.image ? resolve(plan.featured.image) : null;
  const alt = plan.featured?.alt || featuredAlt;
  let featured = '';
  // Only a place that does not have this version yet is sent.
  const placeCard = () => found && record.places?.card?.version !== found.version && place(CARD_PLACE, found, alt, { place: 'card', ...(replace && { replace }) });
  if (removed) {
    warnings.push('The featured image was removed on WordPress, so it stays off.');
    placeCard();
  } else if (own) {
    featured = figure(escape((await rest(`media/${own}?context=edit`)).source_url), '');
    warnings.push('The post already has a featured image set on WordPress, so it stays.');
    placeCard();
  } else if (found) {
    featured = figure(src(found.file), alt);
    if (post.featured_media && post.featured_media === ours?.mediaId && ours.version === found.version) placeCard();
    else place(FEATURED_PLACE, found, alt, { place: 'featured', ...(replace && { replace }) });
  } else empty.push(FEATURED_PLACE);

  const figures = plan.spots.map((entry, i) => {
    const number = numbered.indexOf(spots[i]) + 1 || i + 1;
    let nth = 0;
    const html = (entry.images ?? []).flatMap((item) => {
      if (item.image === 'step') {
        const file = steps.photos.get(item.file);
        if (!file) {
          if (!steps.warnings.some((w) => w.includes(` ${item.file} `))) warnings.push(`The step photo ${item.file} is not in the steps folder.`);
          return [];
        }
        const text = item.alt || spots[i].alt;
        usedPhotos.add(item.file);
        placed.push({ place: spots[i].what, image: stepPhotoName(item.file) });
        placements.push({ place: 'spot', spot: i + 1, role: 'step', photo: item.file, name: `step-${number}-${++nth}`, file: unix(path.relative(cwd, file)), alt: text });
        return [figure(src(file), text)];
      }
      const image = resolve(item.image);
      if (!image) return [];
      const text = item.alt || spots[i].alt;
      place(spots[i].what, image, text, { place: 'spot', spot: i + 1 });
      return [figure(src(image.file), text)];
    });
    if (!html.length) empty.push(spots[i].what);
    return html.join('\n');
  });

  // The rendered content shows the card and the reusable block; the stored content is the fallback when the two disagree.
  const marks = post.content.rendered?.match(/\[IMAGE:/g)?.length ?? 0;
  let body = marks === spots.length && post.content.rendered ? fillRendered(post.content.rendered, spots, figures)
    : spots.reduceRight((html, s, i) => html.slice(0, s.start) + (figures[i] || `<p class="empty">Empty photo spot: ${escape(s.what)}</p>`) + html.slice(s.end), raw);
  if (found) body = addCardPhoto(body, figure(src(found.file), alt));

  // An image the skill already put in the article is not unused. A newer version of it replaces it there.
  const filledBefore = new Set(); // spot texts the skill filled with step photos that are still in the article
  for (const s of record.places?.spots ?? []) {
    for (const i of s.images) {
      const inPost = findImageBlock(raw, i.mediaId);
      if (inPost) used.add(i.role);
      if (i.photo) { // a step photo has no versions
        if (inPost) {
          usedPhotos.add(i.photo);
          filledBefore.add(s.what);
        }
        continue;
      }
      const file = latest(i.role);
      if (!file || Number(path.basename(path.dirname(file)).slice(2)) <= i.version) continue;
      if (!inPost) {
        warnings.push(goneWarning(i.role));
        continue;
      }
      place(s.what, resolve(i.role), i.alt, { place: 'replace', mediaId: i.mediaId });
      body = body.replace(new RegExp(`<img\\b[^>]*\\bwp-image-${i.mediaId}(?!\\d)[^>]*>`), (tag) =>
        `<img src="${src(file)}" alt="${/\salt="([^"]*)"/.exec(tag)?.[1] ?? ''}">`);
    }
  }
  const unused = [
    ...ARTICLE_IMAGES.filter((r) => !used.has(r) && latest(r)).map((r) => PURPOSE_NAMES[r]),
    ...[...steps.photos.keys()].filter((p) => !usedPhotos.has(p)).map(stepPhotoName),
  ];
  const missingSteps = numbered.filter((s) => !filledBefore.has(s.what) && !placements.some((p) => p.spot === spots.indexOf(s) + 1)).map((s) => s.what);
  write(pageFile, page({ title, featured, body, empty, unused, warnings }));
  write(path.join(cwd, previewSnapshotFile(recipe)), JSON.stringify({ postId: post.id, featuredOnSite: post.featured_media || 0, spots: spots.map((s) => s.what), placements }, null, 2));
  return {
    status: 'ready', preview: unix(previewPageFile(recipe)), plan: unix(placementFile(recipe)), editUrl: editLink(post.id),
    placed, empty, unused, warnings,
    stepFolder: steps.folder, stepPhotos: [...steps.photos].map(([photo, file]) => ({ photo, file: unix(path.relative(cwd, file)) })), missingSteps,
  };
}
