// What the preview and the send of a recipe article's images share (ADR 0038): the sentences both say, when the recipe card
// takes a photo, and the record of what is in the draft.
import path from 'node:path';

import { appendRows } from '../commands/log.mjs';
import { readJsonOrNull, writeJsonFile } from '../json.mjs';
import { placementFile, previewPageFile, unix } from '../paths.mjs';
import { writeRecord } from '../wp/record.mjs';
import { editLink, postTitle } from '../wp/rest.mjs';
import { findImageBlock } from '../wp/spots.mjs';
import { PURPOSE_NAMES } from './roles.mjs';
import { stepPhotoName } from './steps.mjs';

const STATES = { publish: 'published', future: 'scheduled', pending: 'waiting for review', private: 'private', trash: 'in the trash' };
const CARD_BLOCK = /<!-- wp:wp-recipe-maker\/recipe \{"id":(\d+)/;

export const refusal = (post) => new Error(`The post "${postTitle(post)}" on the website is ${STATES[post.status] ?? post.status}, not a draft, so its images are not set from here.`);

export const goneWarning = (role) => `The ${PURPOSE_NAMES[role]} image in the article was removed or swapped on WordPress, so it is left alone.`;

export const CARD_BY_HAND = `Add the recipe card photo by hand: in the draft, edit the recipe card and choose the ${PURPOSE_NAMES.featured} image from the Media library.`;

/** What of the photo spots the editor approved: a change to any of it since the preview stops the send. */
export const spotMarks = (spots) => spots.map((s) => [s.what, s.alt, s.size]);

export const imageName = (p) => (p.photo ? stepPhotoName(p.photo) : PURPOSE_NAMES[p.role] ?? path.basename(p.file));

/** The recipe card of the post as it is now -> { id, photo }. Throws when there is none, or it cannot be read. */
export async function readCard(rest, post, record) {
  const id = Number(CARD_BLOCK.exec(post.content.raw)?.[1] ?? record.recipeId);
  if (!id) throw new Error('no recipe card');
  return { id, photo: (await rest(`wprm_recipe/${id}?context=edit`)).featured_media };
}

/**
 * -> why the card keeps what it has, or null when it takes the new photo. `ours` is the record's card entry, `replace` says the
 * editor asked to replace their featured image, `mediaId` is the new upload when it is already known.
 */
export function cardStays(now, ours, replace, mediaId) {
  if (!now && ours && !replace) return 'The recipe card photo was removed on WordPress, so it stays off.';
  if (now && now !== ours?.mediaId && now !== mediaId) return 'The recipe card already has its own photo, so it stays.';
  return null;
}

/** What the record keeps of one placed image. */
export const recordEntry = (p, { mediaId, url }) => ({ role: p.role, ...(p.photo ? { photo: p.photo } : { version: p.version }), file: p.file, mediaId, url, alt: p.alt });

/** A "replace" in the placement plan is for the featured image it was asked for: once that is done, it is dropped. */
function endReplace(cwd, recipe) {
  const file = path.join(cwd, placementFile(recipe));
  const plan = readJsonOrNull(file);
  if (plan?.featured?.replace === undefined) return;
  delete plan.featured.replace;
  writeJsonFile(file, plan);
}

/**
 * Records what one content update put in the draft. `intent` is what it set out to do: {featured, replaced: [{what, from,
 * entry}], spots: [{what, images}]}. `inPost` says which of it the post holds. -> [{place, image, version}] recorded.
 */
export function recordUpdate(cwd, recipe, places, intent, inPost = { featured: () => true, image: () => true }) {
  const added = [];
  const note = (place, e) => added.push({ place, image: imageName(e), ...(e.version && { version: e.version }) });
  if (intent.featured && inPost.featured(intent.featured.mediaId)) {
    places.featured = intent.featured;
    note('Featured image', intent.featured);
    endReplace(cwd, recipe);
  }
  for (const { what, from, entry } of intent.replaced) {
    if (!inPost.image(entry.mediaId)) continue;
    const spot = places.spots?.find((s) => s.images.some((i) => i.mediaId === from));
    if (spot) spot.images = spot.images.map((i) => (i.mediaId === from ? entry : i));
    note(what, entry);
  }
  const filled = intent.spots.filter((s) => s.images.every((i) => inPost.image(i.mediaId)));
  if (filled.length) {
    places.spots = [...(places.spots ?? []).filter((s) => !filled.some((f) => f.what === s.what)), ...filled];
    for (const f of filled) for (const e of f.images) note(f.what, e);
  }
  return added;
}

/** One row in the recipe draft log, with the WordPress link. */
export function logRun(cwd, recipe, post, status, notes) {
  appendRows(cwd, 'draft-recipe', [{
    title: postTitle(post), status, 'path results': unix(previewPageFile(recipe)), 'draft-recipe': editLink(post.id), notes,
  }]);
}

/**
 * A content update whose answer was lost left its intent in the record. The post as it is now says whether it arrived.
 * Changes `record`; writes only local files.
 */
export function recoverUpdate(cwd, recipe, record, post) {
  const intent = record.pending;
  if (!intent) return;
  delete record.pending;
  const places = record.places ?? {};
  const added = recordUpdate(cwd, recipe, places, intent, {
    featured: (id) => post.featured_media === id,
    image: (id) => !!findImageBlock(post.content.raw, id),
  });
  record.places = places;
  if (added.length) record.sent = { at: new Date().toISOString(), empty: intent.empty };
  writeRecord(cwd, recipe, record);
  if (added.length) logRun(cwd, recipe, post, intent.failed ? 'partly done' : 'done', `Images added to the draft. ${intent.notes}`.trim());
}
