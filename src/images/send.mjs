// Puts the approved preview into the WordPress draft (ADR 0038): lighter copies of its images go to the Media library, then one
// update fills the photo spots and sets the featured image, then the recipe card gets its photo. It never sends a status and
// never deletes anything.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

import { appendRows } from '../commands/log.mjs';
import { previewPageFile, previewSnapshotFile, unix } from '../paths.mjs';
import { articleSlug } from '../posts/live-article.mjs';
import { readRecord, writeRecord } from '../wp/record.mjs';
import { editLink, restClient, uploadMedia } from '../wp/rest.mjs';
import { findImageBlock, findSpots, swapImage } from '../wp/spots.mjs';
import { escape, goneWarning, readJson, refusal } from './article.mjs';
import { PURPOSE_NAMES } from './roles.mjs';
import { stepPhotoName } from './steps.mjs';

const UPLOAD_QUALITY = 82;
const FILE_NAMES = { featured: 'featured-image', ingredient: 'ingredients', 'instagram-post': 'instagram-post' };
const CARD_BLOCK = /<!-- wp:wp-recipe-maker\/recipe \{"id":(\d+)/;
const NEW_PREVIEW = 'so nothing was changed. Make a new preview and check it again.';

const nameOf = (p) => (p.photo ? stepPhotoName(p.photo) : PURPOSE_NAMES[p.role] ?? path.basename(p.file));

const imageBlock = ({ mediaId, url, large }, size, alt) => `<!-- wp:image {"id":${mediaId},"sizeSlug":"${size}","linkDestination":"none"} -->
<figure class="wp-block-image size-${size}"><img src="${size === 'large' ? large ?? url : url}" alt="${escape(alt)}" class="wp-image-${mediaId}"/></figure>
<!-- /wp:image -->`;

export async function sendArticle({ cwd, recipe, user, password }) {
  const snapshot = readJson(path.join(cwd, previewSnapshotFile(recipe)));
  const record = readRecord(cwd, recipe);
  if (!snapshot?.placements || record?.postId !== snapshot.postId) throw new Error('There is no preview of this article to send. Make the preview first.');
  if (!snapshot.placements.length) throw new Error('The preview places no image, so there is nothing to add to the draft.');
  const rest = restClient(user, password);

  // The post as it is now; anything but the draft of the preview stops the run.
  const readDraft = async () => {
    const post = await rest(`posts/${record.postId}?context=edit`);
    if (post.status !== 'draft') throw refusal(post);
    const spots = findSpots(post.content.raw);
    if (JSON.stringify(spots.map((s) => s.what)) !== JSON.stringify(snapshot.spots)) throw new Error(`The photo spots in the article changed since the preview, ${NEW_PREVIEW}`);
    return { post, spots };
  };
  await readDraft();

  // Every upload finishes before the post is touched, and each is recorded at once so trying again reuses it.
  const slug = articleSlug(cwd, recipe);
  const failed = [];
  record.uploads ??= [];
  const upload = async (p) => {
    const file = path.join(cwd, p.file);
    const source = fs.readFileSync(file);
    const hash = crypto.createHash('sha1').update(source).digest('hex');
    const known = record.uploads.find((u) => u.hash === hash);
    if (known) return known;
    const data = await sharp(source).rotate().jpeg({ quality: UPLOAD_QUALITY, mozjpeg: true }).toBuffer();
    const media = await uploadMedia(rest, { data, name: `${slug}-${p.name ?? FILE_NAMES[p.role]}`, alt: p.alt });
    const done = { file: p.file, hash, mediaId: media.id, url: media.url, ...(media.large && { large: media.large }) };
    record.uploads.push(done);
    writeRecord(cwd, recipe, record);
    return done;
  };
  const uploaded = new Map();
  for (const p of snapshot.placements) {
    try {
      uploaded.set(p, await upload(p));
    } catch (e) {
      failed.push({ image: nameOf(p), why: e.message });
    }
  }

  const { post, spots } = await readDraft(); // again: the uploads take a while
  const warnings = [];
  const added = [];
  const places = record.places ?? {};
  const set = (p) => ({ role: p.role, ...(p.photo ? { photo: p.photo } : { version: p.version }), file: p.file, mediaId: uploaded.get(p).mediaId, url: uploaded.get(p).url, alt: p.alt });
  const note = (p, place) => added.push({ place, image: nameOf(p), ...(p.version && { version: p.version }) });

  // A newer version takes the place of the old one, only where the old one is still in the post.
  let content = post.content.raw;
  const replaced = [];
  for (const p of snapshot.placements.filter((x) => x.place === 'replace' && uploaded.has(x))) {
    const block = findImageBlock(content, p.mediaId);
    if (!block) {
      warnings.push(goneWarning(p.role));
      continue;
    }
    content = swapImage(content, block, p.mediaId, uploaded.get(p));
    const spot = places.spots?.find((s) => s.images.some((i) => i.mediaId === p.mediaId));
    replaced.push({ p, spot });
  }

  // A spot is filled only when all its images are on the site; otherwise it stays, to be tried again.
  const filled = [];
  for (let i = spots.length - 1; i >= 0; i--) {
    const images = snapshot.placements.filter((p) => p.place === 'spot' && p.spot === i + 1);
    if (!images.length || !images.every((p) => uploaded.has(p))) continue;
    const size = spots[i].size === 'large' ? 'large' : 'full';
    content = content.slice(0, spots[i].start) + images.map((p) => imageBlock(uploaded.get(p), size, p.alt)).join('\n\n') + content.slice(spots[i].end);
    filled.unshift({ i, what: spots[i].what, images });
  }

  const featured = snapshot.placements.find((p) => p.place === 'featured' && uploaded.has(p));
  // A featured image the editor set or removed on WordPress since the preview stays so.
  const theirs = post.featured_media !== snapshot.featuredOnSite && post.featured_media !== places.featured?.mediaId;
  if (featured && theirs) warnings.push(`A featured image was ${post.featured_media ? 'set' : 'removed'} on WordPress since the preview, so it stays ${post.featured_media ? '' : 'off'}`.trim() + '.');
  const update = {
    ...((filled.length || replaced.length) && { content }),
    ...(featured && !theirs && { featured_media: uploaded.get(featured).mediaId }),
  };
  if (Object.keys(update).length) await rest(`posts/${post.id}`, { method: 'POST', json: update });
  if (update.featured_media) {
    places.featured = set(featured);
    note(featured, 'Featured image');
  }
  for (const { p, spot } of replaced) {
    spot.images = spot.images.map((i) => (i.mediaId === p.mediaId ? set(p) : i));
    note(p, spot.what);
  }
  if (filled.length) {
    places.spots = [...(places.spots ?? []).filter((s) => !filled.some((f) => f.what === s.what)), ...filled.map((f) => ({ what: f.what, images: f.images.map(set) }))];
    for (const f of filled) for (const p of f.images) note(p, f.what);
  }

  const card = snapshot.placements.find((p) => (p.place === 'featured' || p.place === 'card') && uploaded.has(p));
  if (card) {
    const byHand = `Add the recipe card photo by hand: in the draft, edit the recipe card and choose the ${PURPOSE_NAMES.featured} image from the Media library.`;
    const id = Number(CARD_BLOCK.exec(post.content.raw)?.[1] ?? record.recipeId);
    try {
      if (!id) throw new Error('no recipe card');
      const now = (await rest(`wprm_recipe/${id}?context=edit`)).featured_media;
      if (!now && places.card && !card.replace) warnings.push('The recipe card photo was removed on WordPress, so it stays off.');
      else if (now && now !== places.card?.mediaId && now !== uploaded.get(card).mediaId) warnings.push('The recipe card already has its own photo, so it stays.');
      else {
        await rest(`wprm_recipe/${id}`, { method: 'POST', json: { featured_media: uploaded.get(card).mediaId } });
        places.card = set(card);
        if (card.place === 'card') note(card, 'Recipe card photo');
      }
    } catch {
      warnings.push(byHand);
    }
  }

  const empty = spots.filter((_, i) => !filled.some((f) => f.i === i)).map((s) => s.what);
  const done = Object.keys(update).length || added.length;
  const status = !done ? 'failed' : failed.length ? 'partly done' : 'done';
  record.places = places;
  if (done) record.sent = { at: new Date().toISOString(), empty };
  writeRecord(cwd, recipe, record);

  const notes = [
    failed.length ? `Not uploaded: ${failed.map((f) => f.image).join(', ')}.` : '',
    empty.length ? `Photo spots still empty: ${empty.join(', ')}.` : '',
    ...warnings,
  ].filter(Boolean).join(' ');
  appendRows(cwd, 'draft-recipe', [{
    title: post.title.raw ?? post.title.rendered, status, 'path results': unix(previewPageFile(recipe)),
    'draft-recipe': editLink(post.id), notes: `${done ? 'Images added to the draft.' : 'No image was added to the draft.'} ${notes}`.trim(),
  }]);
  return { status, editUrl: editLink(post.id), added, empty, failed, warnings };
}
