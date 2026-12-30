// `cirg images preview`: the post's current content on WordPress with the finished images in its photo spots, as a page on the
// editor's computer (ADR 0038). The site is faked at fetch.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PAGE, PLAN, RECORD, article, cirg, fakeSite, image, paragraph, preview, read, readJson, thePost, workFolder, write } from './article-fixtures.mjs';

test('wp create-draft saves a record of the post in the recipe\'s draft folder', async () => {
  const cwd = workFolder({ record: false });
  const draft = {
    title: 'Rice Salad', slug: 'rice-salad', content: `${paragraph('Hi')}\n\n[[RECIPE_CARD]]\n`, categories: ['Recipes'],
    recipe: { name: 'Rice Salad', servings: 2, prep_time: 5, cook_time: 10, ingredients: [{ items: [{ amount: '1', unit: 'cup', name: 'rice' }] }], instructions: [{ steps: ['Cook.'] }] },
  };
  write(cwd, 'projects/rice-salad/draft/draft.json', JSON.stringify(draft));
  const r = await cirg(cwd, fakeSite(), ['wp', 'create-draft', 'projects/rice-salad/draft/draft.json']);
  assert.equal(r.code, 0);
  const record = readJson(cwd, RECORD);
  assert.equal(record.postId, 777);
  assert.equal(record.recipeId, 24258);
  assert.equal(record.slug, 'rice-salad');
});

test('preview: the images sit in their places on the article as it is on WordPress, and nothing is written to the site', async () => {
  const cwd = workFolder();
  image(cwd, 'featured', 2);
  const site = fakeSite({ posts: [thePost({ raw: article({ story: 'Text the editor changed on WordPress.' }) })] });
  const r = await preview(cwd, site);
  assert.equal(r.code, 0);
  assert.equal(r.status, 'ready');
  assert.equal(r.preview, PAGE);
  assert.equal(r.plan, PLAN);
  assert.equal(r.editUrl, 'https://wp.cookitrealgood.com/wp-admin/post.php?post=777&action=edit');
  assert.deepEqual(r.placed, [
    { place: 'Featured image and recipe card photo', image: 'Blog featured', version: 2 },
    { place: 'the finished salad', image: 'Instagram post', version: 1 },
    { place: 'all the ingredients', image: 'Ingredient', version: 1 },
  ]);
  assert.deepEqual(r.empty, ['rice in the pot']);
  assert.deepEqual(r.unused, []);

  const page = read(cwd, PAGE);
  assert.match(page, /Text the editor changed on WordPress\./);
  assert.match(page, /Follow me on PINTEREST/);
  assert.match(page, /<img src="\.\.\/images\/instagram-post\/v-1\/instagram-post\.jpg" alt="rice salad"/);
  assert.match(page, /<img src="\.\.\/images\/ingredient\/v-1\/ingredient\.jpg" alt="ingredients for rice salad"/);
  assert.match(page, /<h1>Rice Salad<\/h1>\s*<figure><img src="\.\.\/images\/featured\/v-2\/featured\.jpg" alt="rice salad"/);
  assert.match(page, /wprm-recipe-container-24258"[^>]*>\s*<figure><img src="\.\.\/images\/featured\/v-2\/featured\.jpg"/);
  assert.doesNotMatch(page, /\[IMAGE: the finished salad/);
  assert.match(page, /rice in the pot/);

  assert.deepEqual(site.writes(), []);
  for (const c of site.calls) assert.equal(c.headers.Authorization, 'Basic ' + Buffer.from('ed:ab cd ef').toString('base64'));
});

test('preview: the plan the agent edits moves, swaps and removes photos', async () => {
  const cwd = workFolder();
  const site = fakeSite();
  await preview(cwd, site);
  const plan = readJson(cwd, PLAN);
  assert.deepEqual(plan.featured, { image: 'featured', alt: 'rice salad' });
  assert.deepEqual(plan.spots.map((s) => [s.what, s.images.map((i) => i.image)]), [['the finished salad', ['instagram-post']], ['all the ingredients', ['ingredient']], ['rice in the pot', []]]);
  plan.spots[2].images = plan.spots[0].images; // moved down
  plan.spots[0].images = [{ image: 'featured', alt: 'salad in a bowl' }];
  plan.spots[1].images = []; // removed
  write(cwd, PLAN, JSON.stringify(plan));

  const r = await preview(cwd, site);
  assert.deepEqual(r.placed.map((p) => [p.place, p.image]), [['Featured image and recipe card photo', 'Blog featured'], ['the finished salad', 'Blog featured'], ['rice in the pot', 'Instagram post']]);
  assert.deepEqual(r.empty, ['all the ingredients']);
  assert.deepEqual(r.unused, ['Ingredient']);
  assert.match(read(cwd, PAGE), /alt="salad in a bowl"/);
});

test('preview: a new version of an image is used, and an image made later fills its place', async () => {
  const cwd = workFolder({ images: ['featured'] });
  const site = fakeSite();
  const first = await preview(cwd, site);
  assert.deepEqual(first.empty, ['the finished salad', 'all the ingredients', 'rice in the pot']);
  assert.match(first.warnings.join('\n'), /Ingredient image has not been made/);

  image(cwd, 'ingredient', 3);
  const second = await preview(cwd, site);
  assert.deepEqual(second.placed.at(-1), { place: 'all the ingredients', image: 'Ingredient', version: 3 });
});

test('preview: a spot the editor filled on WordPress is left as it is, and their own featured image stays', async () => {
  const own = '<!-- wp:image {"id":5} -->\n<figure class="wp-block-image"><img src="https://wp.cookitrealgood.com/mine.jpg" alt="mine" class="wp-image-5"/></figure>\n<!-- /wp:image -->';
  const cwd = workFolder();
  const r = await preview(cwd, fakeSite({ posts: [thePost({ raw: article({ top: own }), featured_media: 41 })] }));
  assert.deepEqual(r.placed.map((p) => [p.place, p.image]), [['Recipe card photo', 'Blog featured'], ['all the ingredients', 'Ingredient']]);
  assert.deepEqual(r.unused, ['Instagram post']);
  assert.match(r.warnings.join('\n'), /already has a featured image/);
  const page = read(cwd, PAGE);
  assert.match(page, /<img src="https:\/\/wp\.cookitrealgood\.com\/mine\.jpg" alt="mine"/);
  assert.match(page, /wp-content\/uploads\/own\.jpg/);
});

test('preview: without a record the post is found by slug and the editor confirms it', async () => {
  const cwd = workFolder({ record: false });
  const site = fakeSite();
  const r = await preview(cwd, site);
  assert.equal(r.status, 'confirm');
  assert.deepEqual(r.posts, [{ postId: 777, title: 'Rice Salad', editUrl: 'https://wp.cookitrealgood.com/wp-admin/post.php?post=777&action=edit' }]);
  assert.equal(fs.existsSync(path.join(cwd, RECORD)), false);
  assert.equal(fs.existsSync(path.join(cwd, PAGE)), false);
  const asked = new URL(site.calls[0].url);
  assert.equal(asked.searchParams.get('slug'), 'rice-salad');
  assert.ok(asked.searchParams.get('status').split(',').includes('draft'));

  const confirmed = await preview(cwd, site, '--post=777');
  assert.equal(confirmed.status, 'ready');
  assert.equal(readJson(cwd, RECORD).postId, 777);
  assert.deepEqual(site.writes(), []);
});

test('preview: with no post on WordPress it says so', async () => {
  const r = await preview(workFolder({ record: false }), fakeSite({ posts: [] }));
  assert.equal(r.status, 'no-post');
  // a recorded post that is gone is looked for again by its slug
  const gone = await preview(workFolder(), fakeSite({ posts: [] }));
  assert.equal(gone.status, 'no-post');
});

test('preview: a post that is not a draft is refused in a plain sentence', async () => {
  for (const [status, word] of [['publish', 'published'], ['future', 'scheduled'], ['pending', 'waiting for review'], ['private', 'private'], ['trash', 'in the trash']]) {
    for (const record of status === 'trash' ? [true] : [true, false]) {
      const cwd = workFolder({ record });
      const site = fakeSite({ posts: [thePost({ status })] });
      await assert.rejects(() => preview(cwd, site), new RegExp(`"Rice Salad" on the website is ${word}, not a draft`));
      assert.equal(fs.existsSync(path.join(cwd, PAGE)), false);
      assert.deepEqual(site.writes(), []);
    }
  }
});

test('preview: a missing or rejected login gives the "connect wp" message', async () => {
  await assert.rejects(() => preview(workFolder({ env: null }), fakeSite()), /connect wp/);
  await assert.rejects(() => preview(workFolder(), fakeSite({ status: 401 })), /connect wp/);
});

test('cirg check: WordPress is an optional account of the image skill', async () => {
  const r = await cirg(workFolder({ env: null }), fakeSite(), ['check', 'cirg-image-edit', '--offline']);
  assert.equal(r.code, 0);
  assert.match(JSON.stringify(r.optional), /WP_USER/);
});
