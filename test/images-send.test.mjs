// `cirg images send`: the images of the approved preview go into the WordPress draft (ADR 0038). The site is faked at fetch.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { article, cirg, fakeSite, preview, read, readJson, RECORD, thePost, workFolder } from './article-fixtures.mjs';

const EDIT = 'https://wp.cookitrealgood.com/wp-admin/post.php?post=777&action=edit';
const UPLOADS = 'https://wp.cookitrealgood.com/wp-content/uploads';
const SIZES = { featured: [1024, 683], ingredient: [1922, 1281], 'instagram-post': [1080, 1080] };

// Real photos, near-lossless like the rendered ones, so the upload copy can be measured.
async function photos(cwd, roles = Object.keys(SIZES), v = 1) {
  for (const role of roles) {
    const [width, height] = SIZES[role];
    const file = path.join(cwd, `output/rice-salad/images/${role}/v-${v}/${role}.jpg`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const noise = { type: 'gaussian', mean: 128, sigma: 30 };
    await sharp({ create: { width, height, channels: 3, noise } }).jpeg({ quality: 100 }).toFile(file);
  }
}

async function ready({ site = fakeSite(), roles, ...folder } = {}) {
  const cwd = workFolder({ images: [], ...folder });
  await photos(cwd, roles);
  await preview(cwd, site);
  return { cwd, site };
}
const send = (cwd, site) => cirg(cwd, site, ['images', 'send', 'rice-salad']);
const contentWrites = (site) => site.writes().filter((c) => /\/posts\/777$/.test(c.url)).map((c) => JSON.parse(c.body));

test('send: the spots are filled, the featured image and card photo set, and no status is sent', async () => {
  const { cwd, site } = await ready();
  assert.deepEqual(site.writes(), []);
  const before = article();
  const original = fs.readFileSync(path.join(cwd, 'output/rice-salad/images/featured/v-1/featured.jpg'));

  const r = await send(cwd, site);
  assert.equal(r.code, 0);
  assert.equal(r.status, 'done');
  assert.equal(r.editUrl, EDIT);
  assert.deepEqual(r.empty, ['rice in the pot']);
  assert.deepEqual(r.failed, []);
  assert.deepEqual(r.added.map((a) => a.image), ['Blog featured', 'Instagram post', 'Ingredient']);

  assert.deepEqual(site.uploads.map((u) => [u.name, u.alt, u.type]), [
    ['rice-salad-featured-image.jpg', 'rice salad', 'image/jpeg'],
    ['rice-salad-instagram-post.jpg', 'rice salad', 'image/jpeg'],
    ['rice-salad-ingredients.jpg', 'ingredients for rice salad', 'image/jpeg'],
  ]);
  const copy = site.uploads[0].bytes;
  assert.ok(copy.length < original.length);
  const { width, height, format } = await sharp(copy).metadata();
  assert.deepEqual([width, height, format], [1024, 683, 'jpeg']);
  assert.deepEqual(fs.readFileSync(path.join(cwd, 'output/rice-salad/images/featured/v-1/featured.jpg')), original);

  const [update, ...more] = contentWrites(site);
  assert.deepEqual(more, []);
  assert.deepEqual(Object.keys(update).sort(), ['content', 'featured_media']);
  assert.equal(update.featured_media, 9000);
  const block = (id, name, alt) => `<!-- wp:image {"id":${id},"sizeSlug":"full","linkDestination":"none"} -->\n<figure class="wp-block-image size-full"><img src="${UPLOADS}/${name}.jpg" alt="${alt}" class="wp-image-${id}"/></figure>\n<!-- /wp:image -->`;
  const spotBlocks = before.split('\n\n').filter((b) => b.includes('[IMAGE:'));
  assert.equal(update.content, before
    .replace(spotBlocks[0], block(9001, 'rice-salad-instagram-post', 'rice salad'))
    .replace(spotBlocks[1], block(9002, 'rice-salad-ingredients', 'ingredients for rice salad')));
  assert.equal(site.card.featured_media, 9000);
  assert.deepEqual(JSON.parse(site.writes().at(-1).body), { featured_media: 9000 });
  assert.equal(site.writes().some((c) => c.method === 'DELETE'), false);

  const record = readJson(cwd, RECORD);
  assert.equal(record.places.featured.mediaId, 9000);
  assert.equal(record.places.card.mediaId, 9000);
  assert.deepEqual(record.places.spots.map((s) => [s.what, s.images.map((i) => [i.role, i.version, i.mediaId])]), [
    ['the finished salad', [['instagram-post', 1, 9001]]], ['all the ingredients', [['ingredient', 1, 9002]]],
  ]);
  assert.deepEqual(record.sent.empty, ['rice in the pot']);

  const rows = read(cwd, 'logs/draft-recipe/log.md').split('\n').filter((l) => l.startsWith('| Rice Salad'));
  assert.equal(rows.length, 1);
  assert.match(rows[0], /\| done \|/);
  assert.ok(rows[0].includes(EDIT));
});

const PLAN = 'projects/rice-salad/draft/placement.json';
const OWN = '<!-- wp:image {"id":5} -->\n<figure class="wp-block-image"><img src="https://wp.cookitrealgood.com/mine.jpg" alt="mine" class="wp-image-5"/></figure>\n<!-- /wp:image -->';
const FAQ = '<!-- wp:yoast/faq-block {"questions":[{"id":"q1","jsonQuestion":"Salt \\u0026 pepper?"}]} -->\n<div class="schema-faq wp-block-yoast-faq-block">Yes.</div>\n<!-- /wp:yoast/faq-block -->';
const rawOf = (site) => site.posts[0].content.raw;
const change = (site, from, to) => { site.posts[0].content.raw = rawOf(site).replace(from, to); };

test('send: text changed on WordPress, an image added by hand, the card, reusable and FAQ blocks come through unchanged', async () => {
  const raw = `${article({ top: OWN, story: 'Text the editor changed on WordPress.' })}\n\n${FAQ}`;
  const { cwd, site } = await ready({ site: fakeSite({ posts: [thePost({ raw })] }) });
  change(site, 'changed on WordPress', 'changed again after the preview');
  const before = rawOf(site);
  await send(cwd, site);
  const ingredients = before.split('\n\n').find((b) => b.includes('[IMAGE: all the ingredients'));
  const [head, tail] = before.split(ingredients);
  assert.ok(rawOf(site).startsWith(head));
  assert.ok(rawOf(site).endsWith(tail));
});

test('send: a post that is no longer a draft is refused with no write', async () => {
  for (const status of ['publish', 'future', 'pending', 'private']) {
    const { cwd, site } = await ready();
    site.posts[0].status = status;
    await assert.rejects(() => send(cwd, site), /not a draft/);
    assert.deepEqual(site.writes(), []);
  }
});

test('send: photo spots that changed since the preview stop the run with no write, also while uploading', async () => {
  const { cwd, site } = await ready();
  change(site, 'rice in the pot', 'rice in the pan');
  await assert.rejects(() => send(cwd, site), /photo spots .* changed since the preview/);
  assert.deepEqual(site.writes(), []);

  const during = fakeSite({ onUpload: (posts) => { posts[0].content.raw = posts[0].content.raw.replace('rice in the pot', 'rice in the pan'); } });
  const next = await ready({ site: during });
  await assert.rejects(() => send(next.cwd, during), /changed since the preview/);
  assert.deepEqual(contentWrites(during), []);
  assert.equal(during.card.featured_media, 0);
});

test('send: without a preview nothing is sent', async () => {
  const site = fakeSite();
  await assert.rejects(() => send(workFolder(), site), /Make the preview first/);
  assert.deepEqual(site.calls, []);
});

test('send: a failed upload keeps its spot, and trying again does not upload the others twice', async () => {
  const site = fakeSite({ failUpload: ['rice-salad-ingredients.jpg'] });
  const { cwd } = await ready({ site });
  const r = await send(cwd, site);
  assert.equal(r.code, 1);
  assert.equal(r.status, 'partly done');
  assert.deepEqual(r.failed.map((f) => f.image), ['Ingredient']);
  assert.match(r.failed[0].why, /upload failed/);
  assert.deepEqual(r.empty, ['all the ingredients', 'rice in the pot']);
  assert.match(rawOf(site), /\[IMAGE: all the ingredients/);
  assert.match(read(cwd, 'logs/draft-recipe/log.md'), /\| partly done \|.*Not uploaded: Ingredient\./);

  const again = fakeSite({ posts: site.posts });
  again.card.featured_media = site.card.featured_media;
  const second = await preview(cwd, again);
  assert.deepEqual(second.unused, []); // the images already in the article are not unused
  const done = await send(cwd, again);
  assert.equal(done.status, 'done');
  assert.deepEqual(again.uploads.map((u) => u.name), ['rice-salad-ingredients.jpg']);
  assert.equal(again.posts[0].featured_media, 9000);
  assert.match(rawOf(again), /rice-salad-ingredients\.jpg/);
  assert.deepEqual(readJson(cwd, RECORD).places.spots.map((s) => s.what), ['the finished salad', 'all the ingredients']);
});

test('send: several photos in one large spot each get their own alt text, and the large copy is used', async () => {
  const { cwd, site } = await ready();
  const plan = readJson(cwd, PLAN);
  plan.spots[2].images = [{ image: 'featured', alt: 'rice "boiling"' }, { image: 'ingredient' }];
  fs.writeFileSync(path.join(cwd, PLAN), JSON.stringify(plan));
  await preview(cwd, site);
  await send(cwd, site);
  const raw = rawOf(site);
  assert.match(raw, /"id":9000,"sizeSlug":"large"[^\n]*\n<figure class="wp-block-image size-large"><img src="[^"]*featured-image-1024x683\.jpg" alt="rice &quot;boiling&quot;"[\s\S]*?<!-- \/wp:image -->\n\n<!-- wp:image \{"id":9002,"sizeSlug":"large"/);
  assert.equal(site.uploads.length, 3); // one upload per picture, however often it is placed
});

test('send: the editor\'s own featured image stays, and the card still gets the blog featured image', async () => {
  const { cwd, site } = await ready({ site: fakeSite({ posts: [thePost({ featured_media: 41 })] }) });
  const r = await send(cwd, site);
  assert.equal(site.posts[0].featured_media, 41);
  assert.equal(site.card.featured_media, 9000);
  assert.deepEqual(r.added.at(-1), { place: 'Recipe card photo', image: 'Blog featured', version: 1 });

  const later = await ready();
  later.site.posts[0].featured_media = 41; // set on WordPress after the preview
  const second = await send(later.cwd, later.site);
  assert.equal(later.site.posts[0].featured_media, 41);
  assert.match(second.warnings.join('\n'), /featured image was set on WordPress/);
});

test('send: a card with its own photo keeps it, and a card photo that cannot be set gets a one-line instruction', async () => {
  const own = await ready({ site: fakeSite({ cardPhoto: 55 }) });
  const r = await send(own.cwd, own.site);
  assert.equal(own.site.card.featured_media, 55);
  assert.match(r.warnings.join('\n'), /recipe card already has its own photo/);

  const refused = await ready({ site: fakeSite({ refuseCard: true }) });
  const second = await send(refused.cwd, refused.site);
  assert.equal(second.status, 'done');
  assert.match(second.warnings.join('\n'), /Add the recipe card photo by hand/);
});

test('send: a rejected login gives the "connect wp" message', async () => {
  const { cwd } = await ready();
  await assert.rejects(() => send(cwd, fakeSite({ status: 401 })), /connect wp/);
});
