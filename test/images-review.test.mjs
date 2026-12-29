// What a second run, a lost answer or a change on WordPress must not break in the images of a recipe draft (ADR 0038). The site
// is faked at fetch.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { PAGE, PLAN, RECORD, article, cirg, fakeSite, heading, paragraph, preview, read, readJson, spot, thePost, workFolder, write } from './article-fixtures.mjs';

const send = (cwd, site) => cirg(cwd, site, ['images', 'send', 'rice-salad']);
const rawOf = (site) => site.posts[0].content.raw;

async function jpeg(cwd, file, width = 64) {
  fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
  const noise = { type: 'gaussian', mean: 128, sigma: 30 };
  await sharp({ create: { width, height: 36, channels: 3, noise } }).jpeg().toFile(path.join(cwd, file));
}
async function folder(options) {
  const cwd = workFolder({ images: [], ...options });
  for (const role of ['featured', 'instagram-post', 'ingredient']) await jpeg(cwd, `output/rice-salad/images/${role}/v-1/${role}.jpg`);
  return cwd;
}
function editPlan(cwd, change) {
  const plan = readJson(cwd, PLAN);
  change(plan);
  write(cwd, PLAN, JSON.stringify(plan));
}

test('replace in the plan applies to the image it was meant to replace, not to one the editor sets later', async () => {
  for (const sendFirst of [true, false]) {
    const site = fakeSite({ posts: [thePost({ featured_media: 41 })] });
    const cwd = await folder();
    await preview(cwd, site);
    editPlan(cwd, (p) => { p.featured.replace = true; });
    const meant = await preview(cwd, site);
    assert.equal(meant.placed[0].place, 'Featured image and recipe card photo');
    if (sendFirst) {
      await send(cwd, site);
      assert.equal(site.posts[0].featured_media, 9000);
    }
    site.posts[0].featured_media = 99; // the editor's own choice
    const later = await preview(cwd, site);
    assert.match(later.warnings.join('\n'), /already has a featured image/);
    assert.equal(later.placed.some((p) => /Featured/.test(p.place)), false);
    if (later.placed.length) await send(cwd, site);
    assert.equal(site.posts[0].featured_media, 99);
  }
});

const steps = (...parts) => ({ raw: parts.join('\n\n') });
async function cook(raw) {
  const site = fakeSite({ posts: [thePost(raw)] });
  const cwd = await folder();
  for (const [name, width] of [['a', 100], ['b', 120]]) await jpeg(cwd, `footage/rice-salad/steps/${name}.jpg`, width);
  return { site, cwd };
}
const give = (cwd, what, file) => editPlan(cwd, (p) => { p.spots.find((s) => s.what === what).images = [{ image: 'step', file }]; });

test('a step is numbered by its place in the article, also after the steps before it were filled', async () => {
  const { site, cwd } = await cook(steps(heading('HOW TO MAKE IT'), spot('step one', 'a'), paragraph('Then.'), spot('step two', 'b')));
  for (const [what, file] of [['step one', 'a.jpg'], ['step two', 'b.jpg']]) {
    await preview(cwd, site);
    give(cwd, what, file);
    await preview(cwd, site);
    await send(cwd, site);
  }
  assert.deepEqual(site.uploads.map((u) => u.name).filter((n) => n.includes('-step-')), ['rice-salad-step-1-1.jpg', 'rice-salad-step-2-1.jpg']);
});

test('a "how to serve" spot is no step, and a step photo there does not take a step\'s name', async () => {
  const { site, cwd } = await cook(steps(spot('top', 't'), heading('HOW TO MAKE IT'), spot('step one', 'a'), heading('HOW TO SERVE'), spot('on the table', 'b')));
  const first = await preview(cwd, site);
  assert.deepEqual(first.missingSteps, ['step one']);
  give(cwd, 'on the table', 'b.jpg');
  give(cwd, 'step one', 'a.jpg');
  await preview(cwd, site);
  await send(cwd, site);
  const names = site.uploads.map((u) => u.name).filter((n) => /a|b/.test(n) && /-(step|photo)-/.test(n));
  assert.equal(names[0], 'rice-salad-step-1-1.jpg');
  assert.equal(names.length, 2);
  assert.doesNotMatch(names[1], /-step-/);
});

test('a content update whose answer is lost is recovered from the post on the next run', async () => {
  for (const next of ['preview', 'send']) {
    const site = fakeSite({ loseUpdate: 1 });
    const cwd = await folder();
    await preview(cwd, site);
    await assert.rejects(() => send(cwd, site), /Could not reach the website/);
    assert.match(rawOf(site), /wp-image-9001/);

    if (next === 'send') await assert.rejects(() => send(cwd, site), /changed since the preview/);
    else await preview(cwd, site);
    const record = readJson(cwd, RECORD);
    assert.equal(record.places.featured.mediaId, 9000);
    assert.deepEqual(record.places.spots.map((s) => [s.what, s.images.map((i) => i.mediaId)]), [['the finished salad', [9001]], ['all the ingredients', [9002]]]);
    assert.deepEqual(record.sent.empty, ['rice in the pot']);
    assert.match(read(cwd, 'logs/draft-recipe/log.md'), /\| Rice Salad \|.*\| done \|.*Images added to the draft\./);

    // they are the skill's own: a new version is offered as a replacement
    await jpeg(cwd, 'output/rice-salad/images/ingredient/v-2/ingredient.jpg', 80);
    const again = await preview(cwd, site);
    assert.deepEqual(again.placed.find((p) => p.image === 'Ingredient'), { place: 'all the ingredients', image: 'Ingredient', version: 2 });
    assert.doesNotMatch(again.warnings.join('\n'), /already has a featured image|removed or swapped|own photo/);
    assert.equal(read(cwd, 'logs/draft-recipe/log.md').split('\n').filter((l) => l.startsWith('| Rice Salad')).length, 1);
  }
});

test('preview shows the recipe card photo only when send will set it, and writes nothing to the site', async () => {
  const cardFigure = /wprm-recipe-container-24258"[^>]*>\s*<figure>/;
  const own = fakeSite({ cardPhoto: 55 });
  const cwd = await folder();
  const r = await preview(cwd, own);
  assert.doesNotMatch(read(cwd, PAGE), cardFigure);
  assert.equal(r.placed[0].place, 'Featured image');
  assert.match(r.warnings.join('\n'), /recipe card already has its own photo/);
  assert.deepEqual(own.writes(), []);

  const free = await folder();
  const site = fakeSite();
  await preview(free, site);
  assert.match(read(free, PAGE), cardFigure);

  const unread = fakeSite();
  const fetch = unread.fetchImpl;
  unread.fetchImpl = async (url, opts) => (String(url).includes('wprm_recipe') ? new Response('{"message":"no"}', { status: 403 }) : fetch(url, opts));
  const third = await folder();
  const refused = await preview(third, unread);
  assert.doesNotMatch(read(third, PAGE), cardFigure);
  assert.match(refused.warnings.join('\n'), /Add the recipe card photo by hand/);
});

test('send is done, not failed, when nothing failed and the featured image and card are only left alone', async () => {
  const site = fakeSite();
  const cwd = await folder({ record: true });
  fs.rmSync(path.join(cwd, 'output/rice-salad/images/ingredient'), { recursive: true });
  fs.rmSync(path.join(cwd, 'output/rice-salad/images/instagram-post'), { recursive: true });
  await preview(cwd, site);
  site.posts[0].featured_media = 41;
  site.card.featured_media = 41;
  const r = await send(cwd, site);
  assert.deepEqual([r.status, r.code, r.added, r.failed], ['done', 0, [], []]);
});

test('a plan naming an image that does not belong in an article is refused plainly', async () => {
  const site = fakeSite();
  const cwd = await folder();
  await jpeg(cwd, 'output/rice-salad/images/pinterest/v-1/pinterest.jpg');
  await preview(cwd, site);
  editPlan(cwd, (p) => { p.spots[2].images = [{ image: 'pinterest' }]; });
  await assert.rejects(() => preview(cwd, site), /"pinterest" .*does not go in an article/);
});

test('an upload is reused only while it is still in the Media library', async () => {
  const site = fakeSite({ failUpload: ['rice-salad-ingredients.jpg'] });
  const cwd = await folder();
  await preview(cwd, site);
  await send(cwd, site);
  write(cwd, RECORD, JSON.stringify({ ...readJson(cwd, RECORD), places: {} }));
  const next = fakeSite({ deletedMedia: [9001] });
  next.card.featured_media = 0;
  await preview(cwd, next);
  await send(cwd, next);
  assert.deepEqual(next.uploads.map((u) => u.name), ['rice-salad-instagram-post.jpg', 'rice-salad-ingredients.jpg']);
});

test('an alt text or size changed on WordPress after the preview stops the send', async () => {
  for (const [from, to] of [['ALT: cooked rice', 'ALT: steamed rice'], ['SIZE: large', 'SIZE: full']]) {
    const site = fakeSite();
    const cwd = await folder();
    await preview(cwd, site);
    site.posts[0].content.raw = rawOf(site).replace(from, to);
    await assert.rejects(() => send(cwd, site), /photo spots .* changed since the preview/);
    assert.deepEqual(site.writes(), []);
  }
});
