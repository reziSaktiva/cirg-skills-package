// Puts the approved preview into the WordPress draft (ADR 0038): lighter copies of its images go to the Media library, then one
// update fills the photo spots and sets the featured image, then the recipe card gets its photo. It never sends a status and
// never deletes anything.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

import { escapeHtml } from '../html.mjs';
import { readJsonOrNull } from '../json.mjs';
import { previewSnapshotFile } from '../paths.mjs';
import { articleSlug } from '../posts/live-article.mjs';
import { readRecord, writeRecord } from '../wp/record.mjs';
import { editLink, restClient, uploadMedia } from '../wp/rest.mjs';
import { findImageBlock, findSpots, swapImage } from '../wp/spots.mjs';
import { CARD_BY_HAND, cardStays, goneWarning, imageName, logRun, readCard, recordEntry, recordUpdate, recoverUpdate, refusal, spotMarks } from './draft.mjs';

const UPLOAD_QUALITY = 82;
const FILE_NAMES = { featured: 'featured-image', ingredient: 'ingredients', 'instagram-post': 'instagram-post' };
const NEW_PREVIEW = 'so nothing was changed. Make a new preview and check it again.';

const imageBlock = ({ mediaId, url, large }, size, alt) => `<!-- wp:image {"id":${mediaId},"sizeSlug":"${size}","linkDestination":"none"} -->
<figure class="wp-block-image size-${size}"><img src="${size === 'large' ? large ?? url : url}" alt="${escapeHtml(alt)}" class="wp-image-${mediaId}"/></figure>
<!-- /wp:image -->`;

export async function sendArticle({ cwd, recipe, user, password }) {
  const snapshot = readJsonOrNull(path.join(cwd, previewSnapshotFile(recipe)));
  const record = readRecord(cwd, recipe);
  if (!snapshot?.placements || record?.postId !== snapshot.postId) throw new Error('There is no preview of this article to send. Make the preview first.');
  if (!snapshot.placements.length) throw new Error('The preview places no image, so there is nothing to add to the draft.');
  const rest = restClient(user, password);

  // The post as it is now; anything but the draft of the preview stops the run.
  const readCheckedPost = async () => {
    const post = await rest(`posts/${record.postId}?context=edit`);
    recoverUpdate(cwd, recipe, record, post);
    if (post.status !== 'draft') throw refusal(post);
    const spots = findSpots(post.content.raw);
    if (JSON.stringify(spotMarks(spots)) !== JSON.stringify(snapshot.spots)) throw new Error(`The photo spots in the article changed since the preview, ${NEW_PREVIEW}`);
    return { post, spots };
  };
  await readCheckedPost();

  // Every upload finishes before the post is touched, and each is recorded at once so trying again reuses it.
  const slug = articleSlug(cwd, recipe);
  const failed = [];
  record.uploads ??= [];
  const upload = async (p) => {
    const file = path.join(cwd, p.file);
    const source = fs.readFileSync(file);
    const hash = crypto.createHash('sha1').update(source).digest('hex');
    const known = record.uploads.find((u) => u.hash === hash);
    if (known) {
      // Only while it is still in the Media library; one deleted there is uploaded again.
      try {
        await rest(`media/${known.mediaId}?context=edit`);
        return known;
      } catch (e) {
        if (e.status !== 404) throw e;
        record.uploads = record.uploads.filter((u) => u !== known);
      }
    }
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
      failed.push({ image: imageName(p), why: e.message });
    }
  }

  const { post, spots } = await readCheckedPost(); // again: the uploads take a while
  const warnings = [];
  const places = record.places ?? {};
  const entry = (p) => recordEntry(p, uploaded.get(p));

  // A newer version takes the place of the old one, only where the old one is still in the post.
  let content = post.content.raw;
  const replaced = [];
  for (const p of snapshot.placements.filter((x) => x.place === 'replace' && uploaded.has(x))) {
    const block = findImageBlock(content, p.mediaId);
    if (!block) {
      if (findImageBlock(content, uploaded.get(p).mediaId)) continue; // already replaced, by a run whose answer was lost
      warnings.push(goneWarning(p.role));
      continue;
    }
    content = swapImage(content, block, p.mediaId, uploaded.get(p));
    const spot = places.spots?.find((s) => s.images.some((i) => i.mediaId === p.mediaId));
    replaced.push({ what: spot.what, from: p.mediaId, entry: entry(p) });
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
  const editorChangedFeatured = post.featured_media !== snapshot.featuredOnSite && post.featured_media !== places.featured?.mediaId;
  if (featured && editorChangedFeatured) warnings.push(`A featured image was ${post.featured_media ? 'set' : 'removed'} on WordPress since the preview, so it stays ${post.featured_media ? '' : 'off'}`.trim() + '.');
  const update = {
    ...((filled.length || replaced.length) && { content }),
    ...(featured && !editorChangedFeatured && { featured_media: uploaded.get(featured).mediaId }),
  };
  const empty = spots.filter((_, i) => !filled.some((f) => f.i === i)).map((s) => s.what);
  const notesNow = () => [
    failed.length ? `Not uploaded: ${failed.map((f) => f.image).join(', ')}.` : '',
    empty.length ? `Photo spots still empty: ${empty.join(', ')}.` : '',
    ...warnings,
  ].filter(Boolean).join(' ');
  const intent = {
    ...(update.featured_media && { featured: entry(featured) }),
    replaced,
    spots: filled.map((f) => ({ what: f.what, images: f.images.map(entry) })),
  };
  // The intent is recorded first: if the answer is lost, the next run finds in the post what arrived.
  if (Object.keys(update).length) {
    record.pending = { ...intent, empty, failed: failed.length, notes: notesNow() };
    writeRecord(cwd, recipe, record);
    await rest(`posts/${post.id}`, { method: 'POST', json: update });
    delete record.pending;
  }
  const added = recordUpdate(cwd, recipe, places, intent);
  const card = snapshot.placements.find((p) => (p.place === 'featured' || p.place === 'card') && uploaded.has(p));
  if (card) {
    try {
      const { id, photo } = await readCard(rest, post, record);
      const stays = cardStays(photo, places.card, card.replace, uploaded.get(card).mediaId);
      if (stays) warnings.push(stays);
      else {
        await rest(`wprm_recipe/${id}`, { method: 'POST', json: { featured_media: uploaded.get(card).mediaId } });
        places.card = entry(card);
        if (card.place === 'card') added.push({ place: 'Recipe card photo', image: imageName(card), version: card.version });
      }
    } catch {
      warnings.push(CARD_BY_HAND);
    }
  }

  // An image or card left alone is not a failure: only an upload that failed is.
  const done = Object.keys(update).length || added.length;
  const status = !failed.length ? 'done' : done ? 'partly done' : 'failed';
  record.places = places;
  if (done) record.sent = { at: new Date().toISOString(), empty };
  writeRecord(cwd, recipe, record);

  logRun(cwd, recipe, post, status, `${done ? 'Images added to the draft.' : 'No image was added to the draft.'} ${notesNow()}`.trim());
  return { status, editUrl: editLink(post.id), added, empty, failed, warnings };
}
