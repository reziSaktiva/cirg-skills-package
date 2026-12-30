import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fetchReferences, htmlToMarkdown, VOICE_POSTS } from '../src/references/fetch.mjs';
import { referencesStatus } from '../src/commands/check.mjs';
import { parseLinkIndex, parseTagIndex, validateDraft } from '../src/wp/validate.mjs';

const post = (n) => ({ slug: `post-${n}`, title: { rendered: `Post &amp; ${n}` }, link: `https://www.cookitrealgood.com/post-${n}/`, date: '2026-01-01', categories: [4], content: { rendered: `<h2>Hi</h2><p>Body <a href="https://www.cookitrealgood.com/x/">x</a></p><ul><li>one</li></ul>` } });

function fake(calls = []) {
  return async (url) => {
    calls.push(url);
    const ok = (json) => ({ ok: true, status: 200, json: async () => json, headers: new Headers() });
    if (url.includes('/tags')) return ok([{ id: 1, name: 'Air Fryer &amp; Co', count: 2 }, { id: 2, name: 'beef', count: 9 }]);
    if (url.includes('/categories')) return ok([{ id: 4, name: 'Recipes' }]);
    if (url.includes('page=2')) return { ok: false, status: 400 };
    return ok([post(1), post(2)]);
  };
}

test('htmlToMarkdown keeps headings, links, lists', () => {
  const md = htmlToMarkdown('<h2>Hi</h2><p>a &amp; <a href="/u">b</a></p><ul><li>one</li></ul>');
  assert.match(md, /## Hi/);
  assert.match(md, /a & \[b\]\(\/u\)/);
  assert.match(md, /- one/);
});

test('fetchReferences writes articles and a link index the validator can read', async () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-ref-'));
  const r = await fetchReferences({ cwd, fetchFn: fake(), now: new Date('2026-02-01') });
  assert.deepEqual(r, { articles: 2, voice: 2, links: 2, tags: 2 });
  const tags = parseTagIndex(fs.readFileSync(path.join(cwd, 'reference/tags.md'), 'utf8'));
  assert.deepEqual([...tags], ['beef', 'air fryer & co']);
  assert.ok(fs.existsSync(path.join(cwd, 'reference/articles/post-1.md')));
  assert.equal(referencesStatus(cwd), 'fresh');
  const links = parseLinkIndex(fs.readFileSync(path.join(cwd, 'reference/links.md'), 'utf8'));
  assert.ok(links.has('https://www.cookitrealgood.com/post-1/'));
});

test('fetchReferences takes recipes and roundups apart, and the voice posts by name', async () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-ref-'));
  const calls = [];
  const withRoundups = fake(calls);
  const described = { ...post(3), yoast_head_json: { description: 'Rice &amp; beans.' } };
  await fetchReferences({ cwd, fetchFn: async (url) => {
    const res = await withRoundups(url);
    if (url.includes('/categories?')) return { ...res, json: async () => [{ id: 4, name: 'Recipes' }, { id: 398, name: 'Recipe Roundups' }] };
    return url.includes('slug=') ? { ...res, json: async () => [described] } : res;
  } });
  assert.ok(calls.some((u) => u.includes('categories=4&categories_exclude=398&per_page=6')));
  assert.ok(calls.some((u) => u.includes('categories=398&per_page=4')));
  assert.ok(calls.some((u) => VOICE_POSTS.every((s) => u.includes(s))));
  assert.deepEqual(fs.readdirSync(path.join(cwd, 'reference/voice')), ['post-3.md']);
  assert.match(fs.readFileSync(path.join(cwd, 'reference/voice/post-3.md'), 'utf8'), /^Description: Rice & beans\.$/m);
  fs.rmSync(path.join(cwd, 'reference/voice'), { recursive: true });
  assert.equal(referencesStatus(cwd), 'missing', 'a folder fetched by an older version is fetched again');
});

test('fetchReferences fails clearly when the API errors', async () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-ref-'));
  await assert.rejects(fetchReferences({ cwd, fetchFn: async () => ({ ok: false, status: 500 }) }), /500/);
});
