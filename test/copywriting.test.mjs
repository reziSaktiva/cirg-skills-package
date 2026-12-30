// What code checks in an article's words (cirg-copywriting, ADR 0039): facts are errors, style is advice.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../src/cli.mjs';
import { hasKeyword, styleAdvice } from '../src/copy/check.mjs';
import { validateDraft } from '../src/wp/validate.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = (t) => `<!-- wp:paragraph -->\n<p>${t}</p>\n<!-- /wp:paragraph -->`;
const h2 = (t) => `<!-- wp:heading -->\n<h2 class="wp-block-heading">${t}</h2>\n<!-- /wp:heading -->`;
const draft = (body = [], over = {}) => ({
  title: 'Rice Salad', slug: 'rice-salad', categories: ['Recipes'], story_source: 'none',
  content: [p('<em>Rice salad for a hot day.</em>'), ...body, h2('RICE SALAD INGREDIENTS'), h2('HOW TO MAKE RICE SALAD'), '[[RECIPE_CARD]]'].join('\n\n'),
  recipe: { name: 'Rice Salad', ingredients: [{ items: [{ name: 'rice' }] }], instructions: [{ steps: ['Toss.'] }] },
  seo: { focus_keyphrase: 'rice salad', meta_description: 'Cold rice, black beans and corn in a lemon dressing: a rice salad that takes 15 minutes and keeps its crunch until you are ready to eat.' },
  ...over,
});
// The usual length, in lines that share nothing with other posts.
const filler = (n) => p(Array.from({ length: n }, (_, i) => `grain${i}`).join(' '));
const errors = (d) => validateDraft(d).errors.join('\n');
const advice = (d, opts) => styleAdvice({ ...d, content: `${d.content}\n\n${filler(950)}` }, { kind: 'recipe', ...opts }).join('\n');

test('a good draft has no errors and no advice', () => {
  assert.equal(errors(draft()), '');
  assert.equal(advice(draft()), '');
});

test('hasKeyword allows other word orders, small words and plurals, and nothing less', () => {
  assert.ok(hasKeyword('Scrambled Eggs in the Air Fryer', 'air fryer scrambled egg recipe'));
  assert.ok(hasKeyword('Beef Stir-Fry', 'beef stir fry'));
  assert.ok(hasKeyword('One potato at a time', 'potatoes'));
  assert.ok(!hasKeyword('Scrambled Eggs', 'air fryer scrambled eggs'));
  assert.ok(!hasKeyword('', 'rice salad'));
});

test('the focus keyword is required in the title, slug, first sentence and meta description', () => {
  assert.match(errors(draft([], { title: 'Picnic Bowl' })), /not in the title/);
  assert.match(errors(draft([], { slug: 'picnic-bowl' })), /not in the web address/);
  assert.match(errors(draft([], { content: draft().content.replace('Rice salad for a hot day.', 'Lunch for a hot day. It is rice salad.') })), /not in the first sentence/);
  assert.match(errors(draft([], { seo: { focus_keyphrase: 'rice salad', meta_description: 'x'.repeat(130) } })), /not in the meta description/);
});

test('with no kitchen story, a person in the article is an error; with one from the editor it is not', () => {
  const withSister = [p('My older sister asks for it.')];
  assert.match(errors(draft(withSister)), /mentions "My older sister"/);
  assert.equal(errors(draft(withSister, { story_source: 'answers' })), '');
  assert.match(errors(draft([], { story_source: 'written' })), /story_source must be/);
  const old = validateDraft(draft([], { story_source: undefined }));
  assert.deepEqual([old.errors.length, old.warnings.length], [0, 1], 'a draft from before this field can still be sent');
});

test('with no kitchen story, something that happened to the editor is an error; talk about the dish is not', () => {
  for (const line of ['My first tray spread everywhere.', 'It is a slow-morning thing in our house.', 'I’ve tested this twice.', 'I always make it on Sundays.']) {
    assert.match(errors(draft([p(line)])), /Only the editor can say what happened/, line);
    assert.equal(errors(draft([p(line)], { story_source: 'answers' })), '', line);
  }
  assert.equal(errors(draft([p('The last job is my favorite one. I like a salad that waits for you, and your family will find the corn first.')])), '');
});

test('style advice: a recipe article much shorter than the usual post is told so, a roundup is not', () => {
  assert.match(styleAdvice(draft(), { kind: 'recipe' }).join(), /words; posts here usually have 1,000 to 1,300/);
  assert.doesNotMatch(styleAdvice({ ...draft(), items: [] }, { kind: 'roundup' }).join(), /usually have/);
});

test('style advice: a roundup that is long around its list is told so; the entries do not count', () => {
  const items = Array.from({ length: 20 }, () => ({ summary: 'word '.repeat(45) }));
  const roundup = (n) => styleAdvice({ ...draft([filler(n)]), items }, { kind: 'roundup' }).join();
  assert.match(roundup(800), /words around the list; roundups here have 550 to 700/);
  assert.doesNotMatch(roundup(600), /around the list/);
});

test('style advice: exclamation marks, worn phrases, length, headings and alt text', () => {
  const routine = p("Before you go, I'd love to hear how it turned out!");
  assert.equal(advice(draft([p('One! Two! Three!'), routine])), '', 'three are fine, and the closing request does not count');
  assert.match(advice(draft([p('One! Two! Three! Four!')])), /4 exclamation marks; keep at most 3/);
  assert.match(advice(draft([p('A real game-changer.')])), /Worn phrases: "game-changer"/);
  assert.match(advice(draft([p('word '.repeat(1700))])), /the most is 1650/);
  assert.match(advice(draft([], { content: p('Rice salad.') + h2('INGREDIENTS') })), /0 of 1 main headings/);
  assert.match(advice(draft(['A', 'B', 'C'].map((x) => h2(`RICE SALAD ${x}`)))), /5 of 5 main headings; let some go/);
  const photo = (alt) => p(`<mark>[IMAGE: the bowl. ALT: ${alt}. SIZE: full]</mark>`);
  assert.match(advice(draft([photo('rice salad')])), /alt text is only the focus keyword/);
  assert.equal(advice(draft([photo('rice salad with corn in a white bowl')])), '');
});

test('style advice: words and openings that echo recent posts, but not kitchen directions', () => {
  const line = 'I put this together the night before a long drive home.';
  const recent = [{ name: 'the post "A"', text: line }, { name: 'the post "B"', text: line }];
  assert.match(advice(draft([p(line)]), { recent }), /Same words as the post "A", the post "B": "i put this together the night before a"/);
  const store = 'Keep it in an airtight container in the fridge for up to 3 days.';
  assert.equal(advice(draft([p(store)]), { recent: [{ name: 'x', text: store }] }), '');
  const same = Array.from({ length: 3 }, (_, i) => ({ name: `${i}`, text: '', description: 'Cold noodles.' }));
  assert.match(advice(draft(), { recent: same }), /starts with "cold", like 3 recent ones/);
});

test('validate prints the advice apart from errors, compared with the articles and the editor\'s other drafts', async () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-copy-'));
  const save = (name, text) => { fs.mkdirSync(path.dirname(path.join(cwd, name)), { recursive: true }); fs.writeFileSync(path.join(cwd, name), text); };
  const line = 'I put this together the night before a long drive home.';
  const other = 'There is a jar of capers at the back of every fridge I open.';
  save('reference/articles/a.md', `# Old Post\n\nURL: x\n\n${line}\n`);
  save('projects/bean-salad/draft/draft.json', JSON.stringify({ title: 'Bean Salad', content: p(other), seo: {} }));
  save('projects/broken/draft/draft.json', '{');
  save('projects/rice-salad/draft/draft.json', JSON.stringify(draft([p(line), p(other), filler(950)], { story_source: 'answers' })));
  const real = { cwd: process.cwd(), log: console.log };
  let out = '';
  process.chdir(cwd);
  console.log = (s) => { out += s; };
  try { assert.equal(await run(['wp', 'validate', 'projects/rice-salad/draft/draft.json']), 0, 'style never fails a draft'); } finally { process.chdir(real.cwd); console.log = real.log; }
  const r = JSON.parse(out);
  assert.deepEqual([r.ok, r.errors], [true, []]);
  assert.equal(r.style.length, 2);
  assert.match(r.style.join('\n'), /the post "Old Post"[\s\S]*your draft "Bean Salad"/);
});

test('both draft skills run the copywriting skill, ask for the kitchen story its way, and review before the editor sees the draft', () => {
  const read = (...f) => fs.readFileSync(path.join(root, 'skills', ...f), 'utf8').replace(/\r\n/g, '\n');
  for (const [skill, ask, show] of [['cirg-create-recipe-draft', '## Step 3. Kitchen story', '## Step 6. Approval'], ['cirg-create-roundup-draft', '## Step 6. Kitchen story', '## Step 7. Approval']]) {
    const t = read(skill, 'SKILL.md');
    const at = (s) => { const i = t.indexOf(s); assert.ok(i >= 0, `${skill}: missing ${s}`); return i; };
    assert.ok(at(ask) < at('review it as in `../cirg-copywriting/SKILL.md`') && at('review it as in') < at(show), skill);
    assert.doesNotMatch(t, /write it for me/i);
    for (const m of t.matchAll(/`((?:\.\.\/[\w-]+\/)?(?:references\/)?[\w-]+\.md)`/g)) if (m[1].includes('/')) assert.ok(fs.existsSync(path.join(root, 'skills', skill, m[1])), m[1]);
  }
  const voice = read('cirg-copywriting', 'references', 'voice.md');
  for (const s of ['Ask me 3 quick questions (Recommended)', "I'll write it", 'Skip']) assert.ok(voice.includes(s), s);
});
