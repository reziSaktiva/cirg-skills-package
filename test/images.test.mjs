import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { fitCrop, resolveCrop, renderRole } from '../src/images/render.mjs';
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
  fs.mkdirSync(path.join(cwd, 'results/drafts'), { recursive: true });
  fs.writeFileSync(path.join(cwd, 'results/drafts', 'fudge-cake.json'), JSON.stringify({
    title: 'Fudge Cake', categories: ['Recipes', 'Desserts'],
    recipe: { ingredients: [{ name: 'Cake', items: [{ name: 'Plain Flour' }, { name: 'Cocoa' }] }] },
  }));
  const planned = await quiet(() => images({ args: ['plan', 'photos'], flags: {}, cwd }));
  assert.equal(planned.code, 0);
  const planFile = path.join(cwd, 'results/images/fudge-cake/crop-plan.json');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  assert.equal(plan.title, 'Fudge Cake');
  assert.equal(plan.category, 'Desserts');
  assert.deepEqual(plan.ingredients, ['Plain Flour', 'Cocoa']);
  for (const r of ROLE_NAMES) plan.outputs[r].source = 'a.png';
  plan.outputs.ingredient.labels = [{ text: 'Plain Flour', x: 400, y: 300 }, { text: 'Cocoa', x: 1200, y: 800 }];
  fs.writeFileSync(planFile, JSON.stringify(plan));
  const applied = await quiet(() => images({ args: ['apply', 'results/images'], flags: {}, cwd }));
  assert.equal(applied.code, 0, applied.out);
  for (const r of ROLE_NAMES) {
    const m = await sharp(path.join(cwd, 'results/images/fudge-cake', `${r}.jpg`)).metadata();
    assert.equal(`${m.width}x${m.height}`, `${ROLES[r].width}x${ROLES[r].height}`, r);
  }
  assert.ok(fs.existsSync(path.join(cwd, 'results/images/fudge-cake/contact-sheet.jpg')));
});

test('bulk plan makes one plan per recipe folder; --only renders just those roles', async () => {
  const cwd = tmp();
  await photo(path.join(cwd, 'bulk', 'one', 'a.png'), 900, 900);
  await photo(path.join(cwd, 'bulk', 'two', 'b.png'), 900, 900);
  await quiet(() => images({ args: ['plan', 'bulk'], flags: {}, cwd }));
  for (const name of ['one', 'two']) {
    const f = path.join(cwd, 'results/images', name, 'crop-plan.json');
    const p = JSON.parse(fs.readFileSync(f, 'utf8'));
    p.title = name.toUpperCase();
    p.category = 'Dinner';
    p.outputs['instagram-post'].source = name === 'one' ? 'a.png' : 'b.png';
    p.outputs.featured.source = name === 'one' ? 'a.png' : 'b.png';
    fs.writeFileSync(f, JSON.stringify(p));
  }
  const r = await quiet(() => images({ args: ['apply'], flags: { only: 'instagram-post' }, cwd }));
  assert.equal(r.code, 0, r.out);
  assert.ok(fs.existsSync(path.join(cwd, 'results/images/one/instagram-post.jpg')));
  assert.ok(!fs.existsSync(path.join(cwd, 'results/images/one/featured.jpg')));
  assert.ok(fs.existsSync(path.join(cwd, 'results/images/two/instagram-post.jpg')));
});

test('apply says what is wrong when the plan has no title or an ingredient has no labels', async () => {
  const cwd = tmp();
  await photo(path.join(cwd, 'p', 'a.png'), 900, 900);
  await quiet(() => images({ args: ['plan', 'p'], flags: {}, cwd }));
  const f = path.join(cwd, 'results/images/p/crop-plan.json');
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
  fs.mkdirSync(path.join(cwd, 'drafts'));
  fs.writeFileSync(path.join(cwd, 'drafts', 'fudge-cake.json'), JSON.stringify({
    title: 'Fudge Cake', categories: ['Desserts'], recipe: { ingredients: [{ name: 'Cake', items: [{ name: 'Flour' }] }] },
  }));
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

test('text outlines never contain NaN (category line "Desserts Recipe")', async () => {
  const { textPath } = await import('../src/images/text.mjs');
  for (const family of ['Ms Madi', 'Lovelo', 'Khula', 'Gabriola']) {
    const p = textPath({ family, weight: 400, text: 'Desserts Recipe CHOCOLATE', size: 96, x: 500, y: 1353, anchor: 'middle' });
    assert.ok(!/NaN|undefined|Infinity/.test(p.d), family);
  }
});
