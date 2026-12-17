// `cirg posts`: the images (#126). The instagram-post image goes to the Instagram feed; the pinterest image goes to Pinterest
// with a title, a board and a link to the live article. Drives the public command with generated images and a stubbed site
// lookup. Buffer is never called (ADR 0027, 0030) and the site is never reached.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import posts from '../src/commands/posts.mjs';
import { RECIPE, capture, workFolder, writeImageVersion, writeFound, writeCaptions, foundOf, readJson, readLf } from './posts-fixtures.mjs';

const SLUG = 'easy-air-fryer-garlic-bread';
const BOARDS = [{ serviceId: 'board-1', name: 'Easy dinners' }, { serviceId: 'board-2', name: 'Bread and baking' }];
const CAPTIONS = {
  'instagram-post': { text: 'Golden, crunchy garlic bread, ready in 8 minutes.' },
  pinterest: { title: 'Air Fryer Garlic Bread', text: 'Crispy outside, soft inside. Ready in 8 minutes.' },
};

const plan = (d, flags = {}, extra = {}) => capture(() => posts({ args: ['plan', RECIPE], flags, cwd: d, ...extra }));
const board = (d, flags) => capture(() => posts({ args: ['board'], flags, cwd: d }));

/** A site that answers like WordPress's public API. `links` maps a slug to the link of its published post; others are not live. */
function site(links = { [SLUG]: `https://wp.cookitrealgood.com/${SLUG}/` }) {
  const calls = [];
  const fetchFn = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const slug = new URL(url).searchParams.get('slug');
    return { ok: true, status: 200, json: async () => (links[slug] ? [{ link: links[slug], slug }] : []) };
  };
  return { fetchFn, calls };
}

async function folder({ images = ['instagram-post', 'pinterest'], found = foundOf(['instagram', 'pinterest'], { pinterestBoards: BOARDS }), captions = CAPTIONS, slug = SLUG } = {}) {
  const d = workFolder();
  for (const role of images) await writeImageVersion(d, role, 1);
  fs.mkdirSync(path.join(d, 'projects', RECIPE, 'draft'), { recursive: true });
  if (slug) fs.writeFileSync(path.join(d, 'projects', RECIPE, 'draft', 'draft.json'), JSON.stringify({ title: 'Air Fryer Garlic Bread', slug }));
  const flags = { found: writeFound(d, found), ...(captions ? { captions: writeCaptions(d, captions) } : {}) };
  return { d, flags };
}
const chooseBoard = (d, flags, name) => board(d, { found: flags.found, choose: name });

test('the instagram-post image: a draft Instagram feed post for the newest version with the approved caption', async () => {
  const { d, flags } = await folder({ images: [] });
  await writeImageVersion(d, 'instagram-post', 1);
  await writeImageVersion(d, 'instagram-post', 2);
  const r = await plan(d, flags);
  assert.equal(r.code, 0);
  assert.equal(r.json.posts.length, 1);
  const [p] = r.json.posts;
  assert.equal(p.target, 'instagram-post');
  assert.equal(p.network, 'instagram');
  assert.equal(p.type, 'post');
  assert.equal(p.version, 'v-2');
  assert.equal(p.upload.file, `output/${RECIPE}/images/instagram-post/v-2/instagram-post.jpg`);
  assert.deepEqual(p.createPost, {
    channelId: 'instagram-1',
    text: CAPTIONS['instagram-post'].text,
    saveToDraft: true,
    metadata: { instagram: { type: 'post', shouldShareToFeed: true, isAiGenerated: false } },
  });
  assert.match(p.record, /record air-fryer-garlic-bread --target=instagram-post --version=2 --channel=instagram-1 --file=instagram-post\.jpg/);
  assert.doesNotMatch(r.printed, /shareNow|"mode"|customScheduled|addToQueue/);
});

test('without a found file: asks the agent to read the account, channels and Pinterest boards (exit 5), nothing written', async () => {
  const { d } = await folder({ images: ['pinterest', 'instagram-post'] });
  fs.rmSync(path.join(d, 'projects', RECIPE, 'posts'), { recursive: true });
  const r = await plan(d);
  assert.equal(r.code, 5);
  assert.deepEqual(r.json.versions.map((v) => v.output).sort(), ['instagram-post', 'pinterest']);
  assert.match(r.json.read.join(' '), /get_channel/);
  assert.match(r.json.read.join(' '), /boards/i);
  assert.ok('pinterestBoards' in r.json.format);
  assert.equal(fs.existsSync(path.join(d, 'cirg.json')), false);
});

test('the AI-generated label on the Instagram feed post is off unless the editor asked for it, like the reel', async () => {
  const flag = async (captions) => {
    const { d, flags } = await folder({ images: ['instagram-post'], captions });
    const r = await plan(d, flags);
    return { r, label: r.json.posts?.[0]?.createPost.metadata.instagram.isAiGenerated };
  };
  assert.equal((await flag(CAPTIONS)).label, false);
  const on = await flag({ ...CAPTIONS, 'instagram-post': { ...CAPTIONS['instagram-post'], aiGenerated: true } });
  assert.equal(on.label, true);
  assert.match(on.r.json.posts[0].summary, /AI-generated label/);
  const bad = await flag({ ...CAPTIONS, 'instagram-post': { ...CAPTIONS['instagram-post'], aiGenerated: 'yes' } });
  assert.equal(bad.r.code, 1);
  assert.match(bad.r.json.refused[0].reason, /aiGenerated.*true or false/);
});

test('no default board: the Pinterest post is refused with the board names to ask the editor, other posts still print', async () => {
  const { d, flags } = await folder();
  const r = await plan(d, flags, site());
  assert.equal(r.code, 1);
  assert.deepEqual(r.json.posts.map((p) => p.target), ['instagram-post']);
  const refusal = r.json.refused.find((x) => x.target === 'pinterest');
  assert.match(refusal.reason, /Easy dinners/);
  assert.match(refusal.reason, /Bread and baking/);
  assert.match(refusal.reason, /cirg:posts -- board/);
  assert.equal(fs.existsSync(path.join(d, 'cirg.json')), false, 'planning never saves a choice');
});

test('the article is not live and no board is saved yet: the pin waits first, the board question comes when it can be posted', async () => {
  const { d, flags } = await folder();
  const waiting = await plan(d, flags, site({}));
  assert.equal(waiting.code, 0, waiting.printed);
  assert.deepEqual(waiting.json.posts.map((p) => p.target), ['instagram-post']);
  assert.deepEqual(waiting.json.refused, []);
  assert.match(waiting.json.skipped[0].note, /not live yet/);
  const offline = await plan(d, flags, { fetchFn: async () => { throw new Error('offline'); } });
  assert.equal(offline.code, 0);
  assert.match(offline.json.skipped[0].note, /could not check the site/i);
  const live = await plan(d, flags, site());
  assert.equal(live.code, 1, 'once the article is live the missing board is the thing to fix');
  assert.match(live.json.refused[0].reason, /No default Pinterest board/);
});

test('the editor\'s board is saved in cirg.json, keeps the other keys, and the next run reuses it', async () => {
  const { d, flags } = await folder();
  fs.writeFileSync(path.join(d, 'cirg.json'), JSON.stringify({ skills: ['cirg-schedule-posts'], agents: ['claude'] }));
  const saved = await chooseBoard(d, flags, 'bread and baking');
  assert.equal(saved.code, 0);
  assert.deepEqual(saved.json.saved, { serviceId: 'board-2', name: 'Bread and baking' });
  const cfg = readJson(d, 'cirg.json');
  assert.deepEqual(cfg.skills, ['cirg-schedule-posts']);
  assert.deepEqual(cfg.agents, ['claude']);
  assert.deepEqual(cfg.posts.pinterestBoard, { serviceId: 'board-2', name: 'Bread and baking' });

  const { fetchFn, calls } = site();
  const r = await plan(d, flags, { fetchFn });
  assert.equal(r.code, 0);
  const pin = r.json.posts.find((p) => p.target === 'pinterest');
  assert.equal(pin.createPost.metadata.pinterest.boardServiceId, 'board-2');
  assert.match(pin.summary, /Bread and baking/);
  assert.equal(calls.length, 1);

  const shown = await board(d, {});
  assert.deepEqual(shown.json.default, { serviceId: 'board-2', name: 'Bread and baking' });
});

test('a board the editor names that is not in the list is refused and nothing is saved; a board ID works too', async () => {
  const { d, flags } = await folder();
  await assert.rejects(() => chooseBoard(d, flags, 'Desserts'), /Easy dinners/);
  assert.equal(fs.existsSync(path.join(d, 'cirg.json')), false);
  await assert.rejects(() => board(d, { found: flags.found }), /--choose/);
  assert.equal((await chooseBoard(d, flags, 'board-1')).json.saved.name, 'Easy dinners');
});

test('Pinterest draft: board, title, description and the link to the live article from the site by slug', async () => {
  const { d, flags } = await folder();
  await chooseBoard(d, flags, 'Easy dinners');
  const { fetchFn, calls } = site();
  const r = await plan(d, flags, { fetchFn });
  assert.equal(r.code, 0);
  assert.deepEqual(r.json.posts.map((p) => p.target).sort(), ['instagram-post', 'pinterest']);
  const pin = r.json.posts.find((p) => p.target === 'pinterest');
  assert.equal(pin.network, 'pinterest');
  assert.equal(pin.type, 'pin');
  assert.equal(pin.channelId, 'pinterest-1');
  assert.equal(pin.upload.file, `output/${RECIPE}/images/pinterest/v-1/pinterest.jpg`);
  assert.deepEqual(pin.createPost, {
    channelId: 'pinterest-1',
    text: 'Crispy outside, soft inside. Ready in 8 minutes.',
    saveToDraft: true,
    metadata: { pinterest: { boardServiceId: 'board-1', title: 'Air Fryer Garlic Bread', url: `https://www.cookitrealgood.com/${SLUG}/` } },
  });
  assert.doesNotMatch(r.printed, /shareNow|"mode"|customScheduled|addToQueue/);
  // the site is asked by the post's slug (from the draft), through the public API, without signing in
  const asked = new URL(calls[0].url);
  assert.equal(asked.origin, 'https://wp.cookitrealgood.com');
  assert.equal(asked.pathname, '/wp-json/wp/v2/posts');
  assert.equal(asked.searchParams.get('slug'), SLUG);
  assert.equal(asked.searchParams.get('status'), 'publish');
  assert.deepEqual(Object.keys(calls[0].init.headers ?? {}).filter((h) => /auth/i.test(h)), []);
});

test('without a saved draft the recipe folder name is used as the slug', async () => {
  const { d, flags } = await folder({ slug: null });
  await chooseBoard(d, flags, 'Easy dinners');
  const { fetchFn, calls } = site({ [RECIPE]: `https://wp.cookitrealgood.com/${RECIPE}/` });
  const r = await plan(d, flags, { fetchFn });
  assert.equal(new URL(calls[0].url).searchParams.get('slug'), RECIPE);
  assert.equal(r.json.posts.find((p) => p.target === 'pinterest').createPost.metadata.pinterest.url, `https://www.cookitrealgood.com/${RECIPE}/`);
});

test('another board for one pin: the captions file names it, the saved default stays', async () => {
  const { d, flags } = await folder({ captions: { ...CAPTIONS, pinterest: { ...CAPTIONS.pinterest, board: 'Bread and baking' } } });
  await chooseBoard(d, flags, 'Easy dinners');
  const r = await plan(d, flags, site());
  assert.equal(r.json.posts.find((p) => p.target === 'pinterest').createPost.metadata.pinterest.boardServiceId, 'board-2');
  assert.equal(readJson(d, 'cirg.json').posts.pinterestBoard.serviceId, 'board-1');

  const bad = await folder({ captions: { ...CAPTIONS, pinterest: { ...CAPTIONS.pinterest, board: 'Desserts' } } });
  const b = await plan(bad.d, bad.flags, site());
  assert.equal(b.code, 1);
  assert.match(b.json.refused[0].reason, /"Desserts" is not one of the Pinterest boards/);
});

test('a one-off board needs no saved default', async () => {
  const { d, flags } = await folder({ captions: { ...CAPTIONS, pinterest: { ...CAPTIONS.pinterest, board: 'board-2' } } });
  const r = await plan(d, flags, site());
  assert.equal(r.code, 0);
  assert.equal(r.json.posts.find((p) => p.target === 'pinterest').createPost.metadata.pinterest.boardServiceId, 'board-2');
});

test('a saved board that is no longer in Buffer\'s list is refused with the list, not used', async () => {
  const { d, flags } = await folder({ found: foundOf(['instagram', 'pinterest'], { pinterestBoards: [BOARDS[1]] }) });
  fs.writeFileSync(path.join(d, 'cirg.json'), JSON.stringify({ posts: { pinterestBoard: BOARDS[0] } }));
  const r = await plan(d, flags, site());
  assert.equal(r.code, 1);
  assert.match(r.json.refused.find((x) => x.target === 'pinterest').reason, /Easy dinners.*no longer|no longer.*Easy dinners/);
  assert.match(r.json.refused.find((x) => x.target === 'pinterest').reason, /Bread and baking/);
});

test('no boards in the found file, or no Pinterest channel: refused with what to read or connect', async () => {
  const none = await folder({ found: foundOf(['instagram', 'pinterest']) });
  const r = await plan(none.d, none.flags, site());
  assert.match(r.json.refused.find((x) => x.target === 'pinterest').reason, /no Pinterest boards/i);
  const noChannel = await folder({ found: foundOf(['instagram']) });
  const c = await plan(noChannel.d, noChannel.flags, site());
  assert.match(c.json.refused.find((x) => x.target === 'pinterest').reason, /no Pinterest channel/i);
});

test('the article is not live yet: Pinterest waits with a note, the other posts are printed, exit 0', async () => {
  const { d, flags } = await folder();
  await chooseBoard(d, flags, 'Easy dinners');
  const r = await plan(d, flags, site({}));
  assert.equal(r.code, 0);
  assert.deepEqual(r.json.posts.map((p) => p.target), ['instagram-post']);
  assert.deepEqual(r.json.refused, []);
  assert.equal(r.json.skipped.length, 1);
  assert.equal(r.json.skipped[0].target, 'pinterest');
  assert.match(r.json.skipped[0].note, /not live yet/);
  assert.match(r.json.skipped[0].note, new RegExp(SLUG));
});

test('the site cannot be reached: Pinterest waits and says the check failed; it is not mistaken for a live article', async () => {
  const { d, flags } = await folder();
  await chooseBoard(d, flags, 'Easy dinners');
  for (const fetchFn of [async () => { throw new Error('offline'); }, async () => ({ ok: false, status: 503, json: async () => ({}) })]) {
    const r = await plan(d, flags, { fetchFn });
    assert.equal(r.code, 0);
    assert.deepEqual(r.json.posts.map((p) => p.target), ['instagram-post']);
    assert.match(r.json.skipped[0].note, /could not check the site/i);
  }
});

test('Pinterest limits: title 100 and description 500 pass; one more is refused with how much to cut', async () => {
  const ok = await folder({ captions: { ...CAPTIONS, pinterest: { title: 'a'.repeat(100), text: 'b'.repeat(500) } } });
  await chooseBoard(ok.d, ok.flags, 'Easy dinners');
  assert.equal((await plan(ok.d, ok.flags, site())).code, 0);

  const long = await folder({ captions: { ...CAPTIONS, pinterest: { title: 'a'.repeat(101), text: 'b'.repeat(501) } } });
  await chooseBoard(long.d, long.flags, 'Easy dinners');
  const { fetchFn, calls } = site();
  const r = await plan(long.d, long.flags, { fetchFn });
  assert.equal(r.code, 1);
  const reasons = r.json.refused.filter((x) => x.target === 'pinterest').map((x) => x.reason).join(' | ');
  assert.match(reasons, /title is 101 characters and Pinterest allows 100/);
  assert.match(reasons, /description is 501 characters and Pinterest allows 500/);
  assert.equal(calls.length, 0, 'nothing to look up when the words must change first');
  assert.deepEqual(r.json.posts.map((p) => p.target), ['instagram-post']);
});

test('Pinterest counts like Buffer: an emoji is 2, so 250 of them are 500 and 251 are over', async () => {
  const fits = await folder({ captions: { ...CAPTIONS, pinterest: { ...CAPTIONS.pinterest, text: '🍞'.repeat(250) } } });
  await chooseBoard(fits.d, fits.flags, 'Easy dinners');
  assert.equal((await plan(fits.d, fits.flags, site())).code, 0);
  const over = await folder({ captions: { ...CAPTIONS, pinterest: { ...CAPTIONS.pinterest, text: '🍞'.repeat(251) } } });
  await chooseBoard(over.d, over.flags, 'Easy dinners');
  assert.equal((await plan(over.d, over.flags, site())).code, 1);
});

test('Pinterest needs an approved title and description; Instagram feed needs a caption over no more than 2,200', async () => {
  for (const pinterest of [undefined, { text: 'x' }, { title: 'x' }, { title: ' ', text: 'x' }]) {
    const { d, flags } = await folder({ captions: { ...CAPTIONS, pinterest } });
    await chooseBoard(d, flags, 'Easy dinners');
    const r = await plan(d, flags, site());
    assert.equal(r.code, 1);
    assert.match(r.json.refused.find((x) => x.target === 'pinterest').reason, /no approved Pinterest (title|description)/i);
  }
  for (const text of [undefined, '', 'a'.repeat(2201), `${'a'.repeat(2199)}\nb`]) {
    const { d, flags } = await folder({ captions: { ...CAPTIONS, 'instagram-post': text === undefined ? undefined : { text } } });
    const r = await plan(d, flags, site());
    assert.equal(r.code, 1);
    assert.match(r.json.refused.find((x) => x.target === 'instagram-post').reason, /no approved Instagram caption|allows 2,200/);
  }
  const { d, flags } = await folder({ captions: { ...CAPTIONS, 'instagram-post': { text: 'a'.repeat(2200) } } });
  assert.equal((await plan(d, flags, site())).json.posts.some((p) => p.target === 'instagram-post'), true);
});

test('only the images that exist are posted; asking for the Pinterest pin alone works', async () => {
  const { d, flags } = await folder({ images: ['pinterest'] });
  await chooseBoard(d, flags, 'Easy dinners');
  const r = await plan(d, { ...flags, outputs: 'pinterest' }, site());
  assert.equal(r.code, 0);
  assert.deepEqual(r.json.posts.map((p) => p.target), ['pinterest']);
  const both = await plan(d, flags, site());
  assert.deepEqual(both.json.posts.map((p) => p.target), ['pinterest'], 'a missing instagram-post image is just not posted');
});

test('a named version of an image is the one posted', async () => {
  const { d, flags } = await folder();
  await writeImageVersion(d, 'pinterest', 2);
  await chooseBoard(d, flags, 'Easy dinners');
  const r = await plan(d, { ...flags, versions: 'pinterest:1' }, site());
  assert.equal(r.json.posts.find((p) => p.target === 'pinterest').version, 'v-1');
  assert.equal((await plan(d, flags, site())).json.posts.find((p) => p.target === 'pinterest').version, 'v-2');
});

test('the skill documents the images in its own reference file', () => {
  const dir = path.join(import.meta.dirname, '..', 'skills', 'cirg-schedule-posts');
  const skill = readLf(dir, 'SKILL.md');
  assert.ok(skill.includes('`references/images.md`'));
  const doc = readLf(dir, 'references', 'images.md');
  for (const s of ['instagram-post', 'pinterest', 'board', 'cirg.json', 'not live', 'https://developers.buffer.com/guides/character-limits.md']) assert.ok(doc.includes(s), s);
});
