import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { randomBytes } from 'node:crypto';
import { fitCrop, resolveCrop, renderRole, JPEG_QUALITY } from '../src/images/render.mjs';
import { fillPattern, readPattern, splitTitle } from '../src/images/pattern.mjs';
import { ROLES, ROLE_NAMES } from '../src/images/roles.mjs';
import { check } from '../src/commands/check.mjs';
import images from '../src/commands/images.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-img-'));

async function photo(file, w, h) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp({ create: { width: w, height: h, channels: 3, background: '#8a5a3a' } }).png().toFile(file);
}

async function quiet(fn) {
  const log = console.log;
  let out = '';
  console.log = (s) => { out += s; };
  try { return { code: await fn(), out }; } finally { console.log = log; }
}

// The work-folder layout (ADR 0023): drafts and plans in projects/<recipe>/, versioned images in output/<recipe>/.
const writeDraft = (cwd, slug, draft) => {
  fs.mkdirSync(path.join(cwd, 'projects', slug, 'draft'), { recursive: true });
  fs.writeFileSync(path.join(cwd, 'projects', slug, 'draft', 'draft.json'), JSON.stringify(draft));
};
const planPath = (cwd, slug) => path.join(cwd, 'projects', slug, 'images', 'crop-plan.json');
const imagePath = (cwd, slug, role, v = 1) => path.join(cwd, 'output', slug, 'images', role, `v-${v}`, `${role}.jpg`);

test('fitCrop reshapes a rough crop to the output aspect and keeps it inside the photo', () => {
  const c = fitCrop({ left: 900, top: 600, width: 400, height: 400 }, 2 / 3, 1000, 800);
  assert.ok(Math.abs(c.width / c.height - 2 / 3) < 0.01);
  assert.ok(c.left >= 0 && c.top >= 0 && c.left + c.width <= 1000 && c.top + c.height <= 800);
});

test('resolveCrop without a crop takes the largest centred area', () => {
  const c = resolveCrop({}, 3000, 2000, 1);
  assert.deepEqual(c, { left: 500, top: 0, width: 2000, height: 2000 });
});

test('splitTitle balances two lines and keeps one word whole', () => {
  assert.deepEqual(splitTitle('Chocolate Fudge Cake'), ['Chocolate', 'Fudge Cake']);
  assert.deepEqual(splitTitle('Brownies'), ['Brownies', '']);
});

test('fillPattern outlines the text and stretches the rules to the words', () => {
  const base = readPattern('pinterest');
  const { svg, fitted } = fillPattern(base, {
    'recipe-title-1': 'CHOCOLATE', 'recipe-title-2': 'FUDGE CAKE', 'category-recipe': 'Desserts Recipe', website: 'COOKITREALGOOD.COM',
  });
  assert.ok(!svg.includes('<text'));
  assert.equal((svg.match(/<path id=/g) ?? []).length, 4);
  assert.equal(fitted['recipe-title-1'], 120);
  assert.notEqual(svg.match(/<rect x="30" y="1333" width="(\d+)"/)[1], '298');
});

test('fillPattern shrinks text that is too wide and drops empty lines', () => {
  const { svg, fitted } = fillPattern(readPattern('pinterest'), {
    'recipe-title-1': { text: 'EXTRAORDINARILY LONG RECIPE', maxWidth: 400 }, 'recipe-title-2': '',
  });
  assert.ok(fitted['recipe-title-1'] < 120);
  assert.ok(!svg.includes('id="recipe-title-2"'));
});

test('check reports the image skill as ready when fonts are bundled', async () => {
  const r = await check('cirg-image-edit', { cwd: tmp(), offline: true, env: {} });
  assert.equal(r.ok, true);
  assert.deepEqual(r.fonts.missing, []);
});

test('plan reads recipe facts from the draft, then apply writes all eight roles and a contact sheet', async () => {
  const cwd = tmp();
  await photo(path.join(cwd, 'photos', 'Fudge Cake', 'a.png'), 1800, 1200);
  writeDraft(cwd, 'fudge-cake', {
    title: 'Fudge Cake', categories: ['Recipes', 'Desserts'],
    recipe: { ingredients: [{ name: 'Cake', items: [{ name: 'Plain Flour' }, { name: 'Cocoa' }] }] },
  });
  const planned = await quiet(() => images({ args: ['plan', 'photos'], flags: {}, cwd }));
  assert.equal(planned.code, 0);
  const planFile = planPath(cwd, 'fudge-cake');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  assert.equal(plan.title, 'Fudge Cake');
  assert.equal(plan.category, 'Desserts');
  assert.deepEqual(plan.ingredients, ['Plain Flour', 'Cocoa']);
  for (const r of ROLE_NAMES) plan.outputs[r].source = 'a.png';
  plan.outputs.ingredient.labels = [{ text: 'Plain Flour', x: 400, y: 300 }, { text: 'Cocoa', x: 1200, y: 800 }];
  fs.writeFileSync(planFile, JSON.stringify(plan));
  const applied = await quiet(() => images({ args: ['apply', 'projects'], flags: {}, cwd }));
  assert.equal(applied.code, 0, applied.out);
  for (const r of ROLE_NAMES) {
    const m = await sharp(imagePath(cwd, 'fudge-cake', r)).metadata();
    assert.equal(`${m.width}x${m.height}`, `${ROLES[r].width}x${ROLES[r].height}`, r);
  }
  assert.ok(fs.existsSync(path.join(cwd, 'output/fudge-cake/images/contact-sheet.jpg')));
  assert.equal(fs.existsSync(path.join(cwd, 'results')), false);
});

test('a revision makes a new version only for the re-rendered type, keeps the old one, and saves the assets used', async () => {
  const cwd = tmp();
  await photo(path.join(cwd, 'footage', 'Fudge Cake', 'a.png'), 1800, 1200);
  await photo(path.join(cwd, 'footage', 'Fudge Cake', 'b.png'), 1800, 1200);
  // No folder given: plan reads footage/.
  await quiet(() => images({ args: ['plan'], flags: { title: 'Fudge Cake', category: 'Desserts' }, cwd }));
  const planFile = planPath(cwd, 'fudge-cake');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  plan.outputs.pinterest.source = 'a.png';
  plan.outputs.featured.source = 'a.png';
  fs.writeFileSync(planFile, JSON.stringify(plan));
  assert.equal((await quiet(() => images({ args: ['apply'], flags: {}, cwd }))).code, 0);
  plan.outputs.pinterest.source = 'b.png';
  fs.writeFileSync(planFile, JSON.stringify(plan));
  const r = await quiet(() => images({ args: ['apply', 'projects/fudge-cake'], flags: { only: 'pinterest' }, cwd }));
  assert.equal(r.code, 0, r.out);
  assert.equal(JSON.parse(r.out)[0].written[0].version, 'v-2');
  assert.ok(fs.existsSync(imagePath(cwd, 'fudge-cake', 'pinterest', 1)), 'v-1 kept');
  assert.ok(fs.existsSync(imagePath(cwd, 'fudge-cake', 'pinterest', 2)));
  assert.ok(!fs.existsSync(imagePath(cwd, 'fudge-cake', 'featured', 2)), 'featured not re-rendered');
  const assets = path.join(cwd, 'output/fudge-cake/images/pinterest/v-2/assets');
  assert.ok(fs.existsSync(path.join(assets, 'source.png')));
  const crop = JSON.parse(fs.readFileSync(path.join(assets, 'crop.json'), 'utf8'));
  assert.equal(crop.source, 'b.png');
  assert.equal(JSON.parse(fs.readFileSync(path.join(assets, 'text.json'), 'utf8')).text.website, 'COOKITREALGOOD.COM');
  assert.ok(fs.existsSync(path.join(cwd, 'output/fudge-cake/images/contact-sheet.jpg')));
  // footage/ is only read.
  assert.deepEqual(fs.readdirSync(path.join(cwd, 'footage', 'Fudge Cake')).sort(), ['a.png', 'b.png']);
});

test('bulk plan makes one plan per recipe folder; --only renders just those roles', async () => {
  const cwd = tmp();
  await photo(path.join(cwd, 'bulk', 'one', 'a.png'), 900, 900);
  await photo(path.join(cwd, 'bulk', 'two', 'b.png'), 900, 900);
  await quiet(() => images({ args: ['plan', 'bulk'], flags: {}, cwd }));
  for (const name of ['one', 'two']) {
    const f = planPath(cwd, name);
    const p = JSON.parse(fs.readFileSync(f, 'utf8'));
    p.title = name.toUpperCase();
    p.category = 'Dinner';
    p.outputs['instagram-post'].source = name === 'one' ? 'a.png' : 'b.png';
    p.outputs.featured.source = name === 'one' ? 'a.png' : 'b.png';
    fs.writeFileSync(f, JSON.stringify(p));
  }
  const r = await quiet(() => images({ args: ['apply'], flags: { only: 'instagram-post' }, cwd }));
  assert.equal(r.code, 0, r.out);
  assert.ok(fs.existsSync(imagePath(cwd, 'one', 'instagram-post')));
  assert.ok(!fs.existsSync(path.join(cwd, 'output/one/images/featured')));
  assert.ok(fs.existsSync(imagePath(cwd, 'two', 'instagram-post')));
});

test('apply says what is wrong when the plan has no title or an ingredient has no labels', async () => {
  const cwd = tmp();
  await photo(path.join(cwd, 'p', 'a.png'), 900, 900);
  await quiet(() => images({ args: ['plan', 'p'], flags: {}, cwd }));
  const f = planPath(cwd, 'p');
  const p0 = JSON.parse(fs.readFileSync(f, 'utf8'));
  p0.outputs.pinterest.source = 'a.png';
  fs.writeFileSync(f, JSON.stringify(p0));
  let r = await quiet(() => images({ args: ['apply', f], flags: {}, cwd }));
  assert.equal(r.code, 1);
  assert.match(r.out, /title is missing/);
  const p = JSON.parse(fs.readFileSync(f, 'utf8'));
  Object.assign(p, { title: 'X Y', category: 'Dinner' });
  p.outputs.ingredient.source = 'a.png';
  fs.writeFileSync(f, JSON.stringify(p));
  r = await quiet(() => images({ args: ['apply', f], flags: {}, cwd }));
  assert.equal(r.code, 1);
  assert.match(r.out, /needs .*labels/);
});

async function solid(file, w, h, colour) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp({ create: { width: w, height: h, channels: 3, background: colour } }).jpeg().toFile(file);
}
const codes = (r) => r.warnings.map((w) => w.code);
const recipe = (title = 'Fudge Cake') => ({ title, category: 'Desserts', seconds: 30 });

test('render warns about white text on a bright photo, not on a dark one', async () => {
  const cwd = tmp();
  await solid(path.join(cwd, 'bright.jpg'), 2000, 3000, '#f2f2f2');
  await solid(path.join(cwd, 'dark.jpg'), 2000, 3000, '#2a2018');
  const bright = await renderRole('cover', { source: 'bright.jpg', crop: null }, recipe(), path.join(cwd, 'bright.jpg'));
  const dark = await renderRole('cover', { source: 'dark.jpg', crop: null }, recipe(), path.join(cwd, 'dark.jpg'));
  assert.ok(codes(bright).includes('text-on-bright'), JSON.stringify(bright.warnings));
  assert.ok(!codes(dark).includes('text-on-bright'), JSON.stringify(dark.warnings));
});

test('render warns when the cropped area is small or the title had to shrink a lot', async () => {
  const cwd = tmp();
  await solid(path.join(cwd, 'small.jpg'), 400, 600, '#2a2018');
  await solid(path.join(cwd, 'big.jpg'), 2000, 3000, '#2a2018');
  const small = await renderRole('pinterest', { source: 'small.jpg', crop: null }, recipe(), path.join(cwd, 'small.jpg'));
  assert.ok(codes(small).includes('small-photo'));
  const long = await renderRole('pinterest', { source: 'big.jpg', crop: null }, recipe('Slow Cooked Honey Garlic Butter Chicken Thighs With Roasted Vegetables And Herbs'), path.join(cwd, 'big.jpg'));
  assert.ok(codes(long).includes('text-shrunk'), JSON.stringify(long.warnings));
  const ok = await renderRole('pinterest', { source: 'big.jpg', crop: null }, recipe(), path.join(cwd, 'big.jpg'));
  assert.deepEqual(ok.warnings, []);
});

test('plan lists what to ask in needsInput, and nothing when the draft has it all', async () => {
  const cwd = tmp();
  await photo(path.join(cwd, 'bare', 'a.png'), 900, 900);
  let r = await quiet(() => images({ args: ['plan', 'bare'], flags: {}, cwd }));
  let out = JSON.parse(r.out);
  assert.deepEqual(out.needsInput.map((n) => n.need), ['title', 'category', 'ingredients']);
  assert.equal(out.needsInput[2].optional, true);
  assert.equal(out.needsInput[0].recipe, 'bare');

  await photo(path.join(cwd, 'full', 'Fudge Cake', 'a.png'), 900, 900);
  writeDraft(cwd, 'fudge-cake', {
    title: 'Fudge Cake', categories: ['Desserts'], recipe: { ingredients: [{ name: 'Cake', items: [{ name: 'Flour' }] }] },
  });
  r = await quiet(() => images({ args: ['plan', 'full'], flags: {}, cwd }));
  out = JSON.parse(r.out);
  assert.deepEqual(out.needsInput, []);
});

test('plan flags a folder that mixes its own photos with recipe subfolders', async () => {
  const cwd = tmp();
  await photo(path.join(cwd, 'mix', 'loose.png'), 900, 900);
  await photo(path.join(cwd, 'mix', 'other', 'b.png'), 900, 900);
  const r = await quiet(() => images({ args: ['plan', 'mix'], flags: {}, cwd }));
  const out = JSON.parse(r.out);
  assert.deepEqual(out.needsInput[0], { need: 'mixed-folder', subfolders: ['other'] });
});

// A grey photo with a stripy "dish" whose centre is at xFrac; blur makes it unsharp.
async function dish(file, xFrac, blur = 0, w = 1800, h = 1200) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const cx = Math.round(w * xFrac);
  const stripes = Array.from({ length: 24 }, (_, i) => `<rect x="${cx - 240 + i * 20}" y="${h / 2 - 200}" width="10" height="400" fill="${i % 2 ? '#222' : '#eee'}"/>`).join('');
  let img = sharp({ create: { width: w, height: h, channels: 3, background: '#808080' } })
    .composite([{ input: Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${stripes}</svg>`) }]);
  if (blur) img = sharp(await img.png().toBuffer()).blur(blur);
  await img.jpeg().toFile(file);
}

test('auto picks the sharpest photo for the close-ups and centres the crop on the dish', async () => {
  const { analyzePhoto, assignRoles } = await import('../src/images/auto.mjs');
  const cwd = tmp();
  await dish(path.join(cwd, 'sharp-left.jpg'), 0.3);
  await dish(path.join(cwd, 'blurry.jpg'), 0.5, 12);
  const a = [await analyzePhoto(path.join(cwd, 'sharp-left.jpg'), 'sharp-left.jpg'), await analyzePhoto(path.join(cwd, 'blurry.jpg'), 'blurry.jpg')];
  assert.ok(a[0].score > a[1].score);
  const { outputs } = assignRoles(a);
  assert.equal(outputs.pinterest.source, 'sharp-left.jpg');
  assert.ok(outputs.pinterest.focus.x < 0.4, JSON.stringify(outputs.pinterest.focus));
  assert.equal(outputs['instagram-post'].source, 'sharp-left.jpg');
});

test('auto stops with needsInput when title or category is missing, and renders when the draft has them', async () => {
  const cwd = tmp();
  await dish(path.join(cwd, 'photos', 'Fudge Cake', 'a.jpg'), 0.5);
  await dish(path.join(cwd, 'photos', 'Fudge Cake', 'b.jpg'), 0.4);
  let r = await quiet(() => images({ args: ['auto', 'photos'], flags: {}, cwd }));
  let out = JSON.parse(r.out);
  assert.equal(out.rendered, false);
  assert.deepEqual(out.needsInput.filter((n) => !n.optional).map((n) => n.need), ['title', 'category']);
  assert.ok(!fs.existsSync(path.join(cwd, 'output/fudge-cake')));

  writeDraft(cwd, 'fudge-cake', { title: 'Fudge Cake', categories: ['Desserts'], recipe: { ingredients: [{ name: 'x', items: [{ name: 'Flour' }] }] } });
  r = await quiet(() => images({ args: ['auto', 'photos'], flags: { force: true }, cwd }));
  out = JSON.parse(r.out);
  assert.equal(r.code, 0, r.out);
  assert.equal(out.rendered, true);
  for (const role of ROLE_NAMES.filter((n) => n !== 'ingredient')) assert.ok(fs.existsSync(imagePath(cwd, 'fudge-cake', role)), role);
  assert.ok(!fs.existsSync(path.join(cwd, 'output/fudge-cake/images/ingredient')));
  assert.ok(!fs.existsSync(path.join(cwd, 'output/fudge-cake/images/sources-sheet.jpg')));
});

test('auto honours photos named with --close-up/--wide/--side/--flat and rejects bad names', async () => {
  const cwd = tmp();
  for (const n of ['a', 'b', 'c', 'd']) await dish(path.join(cwd, 'photos', 'Pie', `${n}.jpg`), 0.5);
  const flags = { 'close-up': 'a.jpg', wide: 'b.jpg', side: 'c.jpg', flat: 'd.jpg' };
  const r = await quiet(() => images({ args: ['auto', 'photos'], flags, cwd }));
  const out = JSON.parse(r.out);
  assert.equal(out.recipes[0].assigned.pinterest, 'a.jpg');
  assert.equal(out.recipes[0].assigned['tiktok-cover'], 'b.jpg');
  assert.equal(out.recipes[0].assigned.featured, 'c.jpg');
  assert.equal(out.recipes[0].ingredientCandidate, 'd.jpg');
  await assert.rejects(() => quiet(() => images({ args: ['auto', 'photos'], flags: { 'close-up': 'nope.jpg', force: true }, cwd })), /not in/);
  await dish(path.join(cwd, 'bulk', 'one', 'a.jpg'), 0.5);
  await dish(path.join(cwd, 'bulk', 'two', 'a.jpg'), 0.5);
  await assert.rejects(() => quiet(() => images({ args: ['auto', 'bulk'], flags: { wide: 'a.jpg' }, cwd })), /one recipe at a time/);
});

test('plan and auto take title, category, seconds and ingredients as flags', async () => {
  const cwd = tmp();
  await dish(path.join(cwd, 'photos', 'Soup', 'a.jpg'), 0.5);
  const flags = { title: 'Tomato Soup', category: 'Dinner', seconds: '45', ingredients: 'Tomatoes, Basil' };
  const r = await quiet(() => images({ args: ['plan', 'photos'], flags, cwd }));
  const out = JSON.parse(r.out);
  assert.deepEqual(out.needsInput, []);
  const plan = JSON.parse(fs.readFileSync(planPath(cwd, 'soup'), 'utf8'));
  assert.deepEqual([plan.title, plan.category, plan.seconds, plan.ingredients], ['Tomato Soup', 'Dinner', 45, ['Tomatoes', 'Basil']]);
  await assert.rejects(() => quiet(() => images({ args: ['plan', 'photos'], flags: { title: true, force: true }, cwd })), /equals sign/);
  await assert.rejects(() => quiet(() => images({ args: ['plan', 'photos'], flags: { seconds: 'soon', force: true }, cwd })), /number/);
});

test('auto: mixed folder blocks until --loose-only, and bulk runs render every recipe', async () => {
  const cwd = tmp();
  await dish(path.join(cwd, 'mix', 'a.jpg'), 0.5);
  await dish(path.join(cwd, 'mix', 'raw', 'b.jpg'), 0.5);
  const facts = { title: 'Pie', category: 'Dinner' };
  let r = await quiet(() => images({ args: ['auto', 'mix'], flags: facts, cwd }));
  let out = JSON.parse(r.out);
  assert.equal(out.rendered, false);
  assert.equal(out.needsInput[0].need, 'mixed-folder');
  r = await quiet(() => images({ args: ['auto', 'mix'], flags: { ...facts, force: true, 'loose-only': true }, cwd }));
  assert.equal(JSON.parse(r.out).rendered, true);

  for (const [slug, title] of [['one', 'One'], ['two', 'Two']]) {
    await dish(path.join(cwd, 'bulk', slug, 'a.jpg'), 0.5);
    writeDraft(cwd, slug, { title, categories: ['Dinner'] });
  }
  r = await quiet(() => images({ args: ['auto', 'bulk'], flags: {}, cwd }));
  out = JSON.parse(r.out);
  assert.equal(r.code, 0, r.out);
  assert.equal(out.rendered, true);
  for (const slug of ['one', 'two']) assert.ok(fs.existsSync(imagePath(cwd, slug, 'pinterest')), slug);
});

test('auto: a named photo is not reused for other roles; damaged JPEGs still analyse', async () => {
  const { analyzePhoto, assignRoles } = await import('../src/images/auto.mjs');
  const cwd = tmp();
  const files = ['a', 'b', 'c'];
  const a = [];
  for (const [i, n] of files.entries()) {
    await dish(path.join(cwd, `${n}.jpg`), 0.3 + i * 0.1);
    a.push(await analyzePhoto(path.join(cwd, `${n}.jpg`), `${n}.jpg`));
  }
  const { outputs } = assignRoles(a, { flat: 'c.jpg' });
  for (const [role, v] of Object.entries(outputs)) assert.notEqual(v.source, 'c.jpg', role);

  const bad = path.join(cwd, 'bad.jpg');
  const whole = fs.readFileSync(path.join(cwd, 'a.jpg'));
  fs.writeFileSync(bad, whole.subarray(0, Math.floor(whole.length * 0.6)));
  const got = await analyzePhoto(bad, 'bad.jpg');
  assert.ok(Number.isFinite(got.score));
});

test('--seconds must be a whole number from 1 to 3600', async () => {
  const cwd = tmp();
  await dish(path.join(cwd, 'photos', 'Soup', 'a.jpg'), 0.5);
  for (const bad of ['0.5', '1e3', '0', '-5', '99999']) {
    await assert.rejects(() => quiet(() => images({ args: ['plan', 'photos'], flags: { seconds: bad, force: true }, cwd })), /whole number/, bad);
  }
});

test('text outlines never contain NaN (category line "Desserts Recipe")', async () => {
  const { textPath } = await import('../src/images/text.mjs');
  for (const family of ['Ms Madi', 'Lovelo', 'Khula', 'Gabriola']) {
    const p = textPath({ family, weight: 400, text: 'Desserts Recipe CHOCOLATE', size: 96, x: 500, y: 1353, anchor: 'middle' });
    assert.ok(!/NaN|undefined|Infinity/.test(p.d), family);
  }
});

test('a one-word title on a medium-dark photo gets no bright-text warning, and a cut-short photo is reported', async () => {
  const cwd = tmp();
  await solid(path.join(cwd, 'mid.jpg'), 2000, 3000, '#555555');
  const r = await renderRole('cover', { source: 'mid.jpg', crop: null }, recipe('Brownies'), path.join(cwd, 'mid.jpg'));
  assert.ok(!codes(r).includes('text-on-bright'), JSON.stringify(r.warnings));
  const whole = fs.readFileSync(path.join(cwd, 'mid.jpg'));
  fs.writeFileSync(path.join(cwd, 'cut.jpg'), whole.subarray(0, Math.floor(whole.length * 0.5)));
  const cut = await renderRole('pinterest', { source: 'cut.jpg', crop: null }, recipe(), path.join(cwd, 'cut.jpg'));
  assert.ok(codes(cut).includes('damaged-photo'), JSON.stringify(cut.warnings));
});

test('plan asks title and category for every recipe in a bulk folder', async () => {
  const cwd = tmp();
  await photo(path.join(cwd, 'bulk', 'One', 'a.png'), 900, 900);
  await photo(path.join(cwd, 'bulk', 'Two', 'a.png'), 900, 900);
  const r = await quiet(() => images({ args: ['plan', 'bulk'], flags: {}, cwd }));
  const need = JSON.parse(r.out).needsInput.filter((n) => !n.optional).map((n) => `${n.need}:${n.recipe}`);
  assert.deepEqual(need, ['title:one', 'category:one', 'title:two', 'category:two']);
});

test('render saves near-lossless JPEG with full colour detail', async () => {
  const cwd = tmp();
  await solid(path.join(cwd, 'big.jpg'), 2000, 3000, '#2a2018');
  const r = await renderRole('instagram-post', { source: 'big.jpg', crop: null }, recipe(), path.join(cwd, 'big.jpg'));
  assert.equal(JPEG_QUALITY, 95);
  const meta = await sharp(r.buffer).metadata();
  assert.equal(meta.format, 'jpeg');
  assert.equal(meta.chromaSubsampling, '4:4:4');
});

test('render encodes at a higher quality than the old 92, not just the constant', async () => {
  const cwd = tmp();
  const file = path.join(cwd, 'noise.png');
  await sharp(randomBytes(1080 * 1080 * 3), { raw: { width: 1080, height: 1080, channels: 3 } }).png().toFile(file);
  const r = await renderRole('instagram-post', { source: 'noise.png', crop: null }, recipe(), file);
  const old = await sharp(file).jpeg({ quality: 92, chromaSubsampling: '4:4:4', mozjpeg: true }).toBuffer();
  assert.ok(r.buffer.length > old.length, `${r.buffer.length} should be larger than ${old.length}`);
});

test('an enlarged crop is rendered anyway and the warning says it was enlarged', async () => {
  const cwd = tmp();
  await solid(path.join(cwd, 'small.jpg'), 400, 600, '#2a2018');
  const r = await renderRole('pinterest', { source: 'small.jpg', crop: null }, recipe(), path.join(cwd, 'small.jpg'));
  assert.ok(r.buffer.length > 0);
  const w = r.warnings.find((x) => x.code === 'small-photo');
  assert.match(w.message, /enlarged/);
});

test('textPath closes every contour, so an outline stroke runs all the way round each letter', async () => {
  const { textPath } = await import('../src/images/text.mjs');
  const { ASSET_FONTS } = await import('../src/video/fonts.mjs');
  const fonts = [{ family: 'Khula', weight: 700 }, ...['Montra-Regular.otf', 'SF-Pro-Text-Medium.otf', 'GoogleSansFlex-ExtraBold.ttf'].map((f) => ({ family: path.join(ASSET_FONTS, f), weight: 400 }))];
  for (const f of fonts) {
    const p = textPath({ ...f, text: 'drf Bread 360°F', size: 80, x: 0, y: 100 });
    for (const d of p.glyphs) {
      const contours = d.match(/M/g).length;
      assert.equal((d.match(/Z/g) ?? []).length, contours, `${path.basename(String(f.family))}: ${d.slice(0, 40)}`);
      assert.ok(d.endsWith('Z'));
    }
  }
});
