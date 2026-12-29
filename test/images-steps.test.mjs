// Step photos (ADR 0038): the editor's own photos in footage/<recipe>/steps/, placed under the steps of the article by
// `cirg images preview` and `send`. The site is faked at fetch.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { PAGE, PLAN, RECORD, article, cirg, fakeSite, heading, paragraph, preview, read, readJson, spot, thePost, workFolder, write } from './article-fixtures.mjs';

const STEPS = 'footage/rice-salad/steps';

async function photo(cwd, file, width = 2400, height = 1800, background = '#883322') {
  fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
  await sharp({ create: { width, height, channels: 3, background } }).jpeg().toFile(path.join(cwd, file));
}

test('image commands: the steps folder is neither a recipe nor a mixed folder, a real mixed folder still asks', async () => {
  const cwd = workFolder({ images: [] });
  const site = fakeSite();
  const plan = (folder) => cirg(cwd, site, ['images', 'plan', folder, '--force']);
  await photo(cwd, `${STEPS}/1.jpg`);
  await photo(cwd, 'footage/soup/a.jpg');
  await photo(cwd, 'footage/soup/steps/1.jpg');

  // only step photos: not a recipe
  await assert.rejects(() => plan('footage/rice-salad'), /No photos/);
  assert.deepEqual((await plan('footage')).recipes.map((r) => r.recipe), ['soup']);

  const one = await plan('footage/soup');
  assert.deepEqual(one.recipes.map((r) => [r.recipe, r.photos]), [['soup', 1]]);
  assert.equal(one.needsInput.some((n) => n.need === 'mixed-folder'), false);

  await photo(cwd, 'footage/soup/other/b.jpg');
  assert.deepEqual((await plan('footage/soup')).needsInput[0], { need: 'mixed-folder', subfolders: ['other'] });
});

// An article with three steps.
const cooking = () => article().replace(spot('rice in the pot', 'cooked rice', 'large'), [
  spot('rice in the pot', 'cooked rice', 'large'), paragraph('Chop.'), spot('chopped herbs', 'herbs', 'large'),
  paragraph('Toss.'), spot('tossed salad', 'tossing the salad', 'large'),
].join('\n\n'));
const STEP_SPOTS = ['rice in the pot', 'chopped herbs', 'tossed salad'];
const kitchen = (folder) => ({ cwd: workFolder(folder), site: fakeSite({ posts: [thePost({ raw: cooking() })] }) });
// What the agent writes after looking at the photos: { 'spot text': ['file', ...] }.
function assign(cwd, bySpot) {
  const plan = readJson(cwd, PLAN);
  for (const s of plan.spots) if (bySpot[s.what]) s.images = bySpot[s.what].map((x) => ({ image: 'step', ...(typeof x === 'string' ? { file: x } : x) }));
  write(cwd, PLAN, JSON.stringify(plan));
}

test('preview: with no steps folder, or an empty one, the steps are reported missing and nothing else is affected', async () => {
  const { cwd, site } = kitchen();
  for (const make of [() => {}, () => fs.mkdirSync(path.join(cwd, STEPS), { recursive: true })]) {
    make();
    const r = await preview(cwd, site);
    assert.equal(r.status, 'ready');
    assert.equal(r.stepFolder, STEPS);
    assert.deepEqual(r.stepPhotos, []);
    assert.deepEqual(r.missingSteps, STEP_SPOTS);
    assert.equal(r.placed.length, 3);
  }
});

test('preview: step photos are listed, resized to 1920x1080 and, once matched, shown under their steps in order', async () => {
  const { cwd, site } = kitchen();
  await photo(cwd, `${STEPS}/a.jpg`);
  await photo(cwd, `${STEPS}/b.jpg`, 3000, 4000);
  await photo(cwd, `${STEPS}/dog.jpg`);
  const original = fs.readFileSync(path.join(cwd, `${STEPS}/a.jpg`));

  const first = await preview(cwd, site);
  assert.deepEqual(first.stepPhotos.map((p) => p.photo), ['a.jpg', 'b.jpg', 'dog.jpg']);
  assert.deepEqual(first.unused, ['Step photo a.jpg', 'Step photo b.jpg', 'Step photo dog.jpg']);
  for (const p of first.stepPhotos) {
    const { width, height } = await sharp(path.join(cwd, p.file)).metadata();
    assert.deepEqual([width, height], [1920, 1080]);
  }
  assert.deepEqual(fs.readFileSync(path.join(cwd, `${STEPS}/a.jpg`)), original);

  assign(cwd, { 'rice in the pot': [{ file: 'a.jpg', alt: 'rice boiling' }, { file: 'b.jpg', alt: 'rice drained' }] });
  const r = await preview(cwd, site);
  assert.deepEqual(r.placed.filter((p) => p.place === 'rice in the pot'), [
    { place: 'rice in the pot', image: 'Step photo a.jpg' }, { place: 'rice in the pot', image: 'Step photo b.jpg' },
  ]);
  assert.deepEqual(r.missingSteps, ['chopped herbs', 'tossed salad']);
  assert.deepEqual(r.unused, ['Step photo dog.jpg']);
  const page = read(cwd, PAGE);
  assert.match(page, /alt="rice boiling"[\s\S]*alt="rice drained"/);
  assert.match(page, /<li>Step photo dog\.jpg<\/li>/);
  assert.deepEqual(site.writes(), []);

  // moved, and one removed
  const plan = readJson(cwd, PLAN);
  const rice = plan.spots.find((s) => s.what === 'rice in the pot');
  plan.spots.find((s) => s.what === 'tossed salad').images = [rice.images[1]];
  rice.images = [];
  write(cwd, PLAN, JSON.stringify(plan));
  const moved = await preview(cwd, site);
  assert.deepEqual(moved.placed.filter((p) => /Step/.test(p.image)), [{ place: 'tossed salad', image: 'Step photo b.jpg' }]);
  assert.deepEqual(moved.unused, ['Step photo a.jpg', 'Step photo dog.jpg']);
});

test('preview: damaged and very small step photos are reported in a plain sentence', async () => {
  const { cwd, site } = kitchen();
  await photo(cwd, `${STEPS}/tiny.jpg`, 640, 480);
  write(cwd, `${STEPS}/broken.jpg`, 'not a picture');
  const r = await preview(cwd, site);
  assert.deepEqual(r.stepPhotos.map((p) => p.photo), ['tiny.jpg']);
  assert.match(r.warnings.join('\n'), /The step photo tiny\.jpg is small \(640x480\), so it may look soft\./);
  assert.match(r.warnings.join('\n'), /The step photo broken\.jpg is damaged and cannot be read, so it is left out\./);
  assign(cwd, { 'rice in the pot': ['broken.jpg'], 'chopped herbs': ['gone.jpg'] });
  const next = await preview(cwd, site);
  assert.match(next.warnings.join('\n'), /gone\.jpg is not in the steps folder/);
  assert.deepEqual(next.missingSteps, STEP_SPOTS);
});

test('send: step photos are uploaded under the article slug and step, each with its alt text, and missing ones keep their spots', async () => {
  const { cwd, site } = kitchen({ images: [] });
  await photo(cwd, `${STEPS}/a.jpg`);
  await photo(cwd, `${STEPS}/b.jpg`, 2400, 1800, '#228833');
  await photo(cwd, `${STEPS}/c.jpg`, 2400, 1800, '#223388');
  await preview(cwd, site);
  assign(cwd, { 'rice in the pot': [{ file: 'a.jpg', alt: 'rice boiling' }, { file: 'b.jpg', alt: 'rice drained' }], 'tossed salad': ['c.jpg'] });
  await preview(cwd, site);

  const r = await cirg(cwd, site, ['images', 'send', 'rice-salad']);
  assert.equal(r.status, 'done');
  assert.deepEqual(r.empty, ['the finished salad', 'all the ingredients', 'chopped herbs']);
  assert.deepEqual(site.uploads.filter((u) => u.name.includes('step')).map((u) => [u.name, u.alt]), [
    ['rice-salad-step-1-1.jpg', 'rice boiling'], ['rice-salad-step-1-2.jpg', 'rice drained'], ['rice-salad-step-3-1.jpg', 'tossing the salad'],
  ]);
  const raw = site.posts[0].content.raw;
  assert.match(raw, /size-large"><img src="[^"]*step-1-1-1024x683\.jpg" alt="rice boiling"[\s\S]*step-1-2-1024x683\.jpg" alt="rice drained"/);
  assert.match(raw, /\[IMAGE: chopped herbs/);
  assert.deepEqual(readJson(cwd, RECORD).places.spots.find((s) => s.what === 'rice in the pot').images.map((i) => i.photo), ['a.jpg', 'b.jpg']);

  // what is in the article is not unused, and its step is not missing
  const again = await preview(cwd, site);
  assert.deepEqual(again.unused, []);
  assert.deepEqual(again.missingSteps, ['chopped herbs']);
});
