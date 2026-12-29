// A new version of an image already in the draft replaces it there, through the same preview and send (ADR 0038). The site is faked at fetch.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { article, cirg, fakeSite, PAGE, preview, read, readJson, RECORD, rendered, thePost, workFolder } from './article-fixtures.mjs';

const send = (cwd, site) => cirg(cwd, site, ['images', 'send', 'rice-salad']);
const rawOf = (site) => site.posts[0].content.raw;
const change = (site, from, to) => {
  const raw = rawOf(site).replace(from, to);
  site.posts[0].content = { raw, rendered: rendered(raw) };
};
const contentWrites = (writes) => writes.filter((c) => /\/posts\/777$/.test(c.url)).map((c) => JSON.parse(c.body));

async function photo(cwd, role, v = 1) {
  const file = path.join(cwd, `output/rice-salad/images/${role}/v-${v}/${role}.jpg`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const noise = { type: 'gaussian', mean: 128, sigma: 30 };
  await sharp({ create: { width: 60, height: 40, channels: 3, noise } }).jpeg().toFile(file);
}

// A draft the skill has already put all three images in: featured 9000, Instagram post 9001, ingredient 9002.
async function inDraft(options = {}) {
  const site = fakeSite(options);
  const cwd = workFolder({ images: [] });
  for (const role of ['featured', 'instagram-post', 'ingredient']) await photo(cwd, role);
  await preview(cwd, site);
  await send(cwd, site);
  const sent = site.writes().length;
  return { cwd, site, newWrites: () => site.writes().slice(sent) };
}

test('replace: the preview shows the new version, send swaps only that image, keeps the editor\'s changes and records it', async () => {
  const { cwd, site, newWrites } = await inDraft();
  change(site, 'alt="ingredients for rice salad"', 'alt="my own words"');
  const before = rawOf(site);
  await photo(cwd, 'ingredient', 2);
  await photo(cwd, 'pinterest', 2); // not used in the article

  const p = await preview(cwd, site);
  assert.deepEqual(p.placed, [{ place: 'all the ingredients', image: 'Ingredient', version: 2 }]);
  assert.deepEqual(p.unused, []);
  const page = read(cwd, PAGE);
  assert.match(page, /images\/ingredient\/v-2\/ingredient\.jpg" alt="my own words"/);
  assert.doesNotMatch(page, /rice-salad-ingredients\.jpg/);
  assert.deepEqual(newWrites(), []);

  const r = await send(cwd, site);
  assert.equal(r.status, 'done');
  assert.deepEqual(r.added, [{ place: 'all the ingredients', image: 'Ingredient', version: 2 }]);
  const [upload, update, ...more] = newWrites();
  assert.deepEqual(more, []);
  assert.match(upload.url, /\/media\?/);
  assert.deepEqual(JSON.parse(update.body), {
    content: before
      .replace('"id":9002', '"id":9003')
      .replace('wp-image-9002', 'wp-image-9003'),
  });
  assert.equal(site.writes().some((c) => c.method === 'DELETE'), false);
  const images = readJson(cwd, RECORD).places.spots.flatMap((s) => s.images.map((i) => [i.role, i.version, i.mediaId]));
  assert.deepEqual(images, [['instagram-post', 1, 9001], ['ingredient', 2, 9003]]);
});

test('replace: an image the editor removed or swapped on WordPress is left alone and reported', async () => {
  const { cwd, site, newWrites } = await inDraft();
  change(site, /<!-- wp:image \{"id":9001[\s\S]*?<!-- \/wp:image -->/, '');
  change(site, '"id":9002', '"id":55');
  change(site, 'wp-image-9002', 'wp-image-55');
  await photo(cwd, 'instagram-post', 2);
  await photo(cwd, 'ingredient', 2);

  const p = await preview(cwd, site);
  assert.deepEqual(p.placed, []);
  assert.match(p.warnings.join('\n'), /Instagram post image .* removed or swapped on WordPress/);
  assert.match(p.warnings.join('\n'), /Ingredient image .* removed or swapped on WordPress/);
  await assert.rejects(() => send(cwd, site), /places no image/);
  assert.deepEqual(newWrites(), []);
});

test('replace: an image removed after the preview is left alone and reported', async () => {
  const { cwd, site, newWrites } = await inDraft();
  await photo(cwd, 'ingredient', 2);
  await preview(cwd, site);
  change(site, /<!-- wp:image \{"id":9002[\s\S]*?<!-- \/wp:image -->/, '');
  const r = await send(cwd, site);
  assert.deepEqual(contentWrites(newWrites()), []);
  assert.deepEqual(r.added, []);
  assert.match(r.warnings.join('\n'), /Ingredient image .* removed or swapped on WordPress/);
  assert.equal(readJson(cwd, RECORD).places.spots[1].images[0].version, 1);
});

test('replace: a new blog featured image updates the featured image and the card photo', async () => {
  const { cwd, site, newWrites } = await inDraft();
  await photo(cwd, 'featured', 2);
  const p = await preview(cwd, site);
  assert.deepEqual(p.placed.map((x) => [x.image, x.version]), [['Blog featured', 2]]);
  const r = await send(cwd, site);
  assert.equal(r.status, 'done');
  assert.equal(site.posts[0].featured_media, 9003);
  assert.equal(site.card.featured_media, 9003);
  assert.deepEqual(contentWrites(newWrites()), [{ featured_media: 9003 }]);
  const { places } = readJson(cwd, RECORD);
  assert.deepEqual([places.featured.version, places.card.version], [2, 2]);
});

test('replace: a featured image or card photo the editor changed or removed on WordPress stays', async () => {
  for (const theirs of [41, 0]) {
    const { cwd, site, newWrites } = await inDraft();
    site.posts[0].featured_media = theirs;
    site.card.featured_media = theirs;
    await photo(cwd, 'featured', 2);
    const p = await preview(cwd, site);
    assert.deepEqual(p.placed, []);
    assert.match(p.warnings.join('\n'), /recipe card (already has its own photo|photo was removed)/);
    await assert.rejects(() => send(cwd, site), /places no image/);
    assert.equal(site.posts[0].featured_media, theirs);
    assert.equal(site.card.featured_media, theirs);
    assert.deepEqual(newWrites(), []);
  }
});

test('replace: a post that is no longer a draft is refused with no write', async () => {
  const { cwd, site, newWrites } = await inDraft({ posts: [thePost({ raw: article() })] });
  await photo(cwd, 'ingredient', 2);
  await preview(cwd, site);
  site.posts[0].status = 'publish';
  await assert.rejects(() => send(cwd, site), /not a draft/);
  await assert.rejects(() => preview(cwd, site), /not a draft/);
  assert.deepEqual(newWrites(), []);
});
