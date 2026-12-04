import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, renderMarkdown } from '../src/keywords/plan.mjs';
import { applyPlan } from '../src/keywords/apply.mjs';

const DB = 'a'.repeat(32);
const schema = {
  properties: {
    'Focus Keyword': { type: 'title' },
    'Keyword Status': { type: 'select', select: { options: ['AI Processing', 'In Review', 'Rejected'].map((name) => ({ name })) } },
    KD: { type: 'number' }, SV: { type: 'number' },
    'Country (Ahref)': { type: 'multi_select', multi_select: { options: ['USA', 'Australia', 'UK'].map((name) => ({ name })) } },
    Note: { type: 'rich_text' },
  },
};
const page = (id, kw, extra = {}) => ({
  id,
  properties: {
    'Focus Keyword': { title: [{ plain_text: kw }] },
    'Keyword Status': { select: { name: 'AI Processing' } },
    KD: { number: extra.kd ?? null }, SV: { number: extra.sv ?? null },
    'Country (Ahref)': { multi_select: (extra.country ?? []).map((name) => ({ name })) },
    Note: { rich_text: extra.note ? [{ type: 'text', text: { content: extra.note }, plain_text: extra.note }] : [] },
  },
});

function fakeNotion(pages) {
  const writes = [];
  return {
    writes,
    getDatabase: async () => schema,
    queryQueue: async () => ({ pages, hasMore: false }),
    getPage: async (id) => pages.find((p) => p.id === id),
    updatePage: async (id, properties) => { writes.push({ id, properties }); },
  };
}

function fakeDfs({ us = {}, au = {}, click = {}, fail = false } = {}) {
  const calls = [];
  const map = (o) => new Map(Object.entries(o));
  return {
    calls,
    overview: async (kws, loc) => { calls.push(loc); return fail ? { ok: false, cost: 0.01, reason: 'status 50000' } : { ok: true, cost: 0.1, byKeyword: map(loc === 'United States' ? us : au) }; },
    clickstream: async () => { calls.push('click'); return { ok: true, cost: 0.01, byKeyword: map(click) }; },
  };
}

const pages = () => [
  page('p1', 'Beef Stir Fry', { kd: 5, sv: 10, country: ['UK'] }),
  page('p2', 'zzzxqy nonsense'),
  page('p3', 'ab'),
  page('p4', ''),
];

test('plan: data -> In Review, no data -> Rejected with note, short -> Rejected, empty -> skip', async () => {
  const dfs = fakeDfs({
    us: { 'beef stir fry': { sv: 5000, kd: 20 } },
    au: { 'beef stir fry': { sv: 100, kd: 20 } },
    click: { 'beef stir fry': [{ iso: 'US', sv: 900 }, { iso: 'AU', sv: 100 }, { iso: 'GB', sv: 50 }] },
  });
  const plan = await buildPlan({ notion: fakeNotion(pages()), dfs, databaseId: DB, now: new Date('2026-12-05T10:00:00Z') });
  const by = Object.fromEntries(plan.rows.map((r) => [r.keyword || '(empty)', r]));
  assert.deepEqual([by['Beef Stir Fry'].status, by['Beef Stir Fry'].kd, by['Beef Stir Fry'].sv, by['Beef Stir Fry'].from], ['In Review', 20, 5000, 'US']);
  assert.deepEqual(by['Beef Stir Fry'].country, ['USA', 'Australia']);
  assert.equal(by['Beef Stir Fry'].tier, 1);
  assert.match(by['Beef Stir Fry'].noteLine, /^Previous values: KD 5, SV 10, Country UK \(replaced 2026-12-05\)\.$/);
  assert.equal(by['zzzxqy nonsense'].status, 'Rejected');
  assert.match(by['zzzxqy nonsense'].noteLine, /^No data in DataForSEO \(checked 2026-12-05\)\. Check the spelling\.$/);
  assert.match(by.ab.noteLine, /^Not checked: keyword too long or too short/);
  assert.equal(by['(empty)'].action, 'skip');
  assert.equal(plan.cost, 0.21);
  assert.match(renderMarkdown(plan), /Nothing has been written to Notion yet/);
});

test('plan: a failed DataForSEO call leaves checkable rows unchecked and never rejects them', async () => {
  const plan = await buildPlan({ notion: fakeNotion(pages()), dfs: fakeDfs({ fail: true }), databaseId: DB });
  const by = Object.fromEntries(plan.rows.map((r) => [r.keyword || '(empty)', r]));
  assert.equal(by['Beef Stir Fry'].action, 'unchecked');
  assert.equal(by['zzzxqy nonsense'].action, 'unchecked');
  assert.equal(by.ab.action, 'reject'); // never sent, so it is not an error case
});

test('plan: schema problems stop the run in plain words', async () => {
  const notion = { ...fakeNotion([]), getDatabase: async () => ({ properties: {} }) };
  await assert.rejects(buildPlan({ notion, dfs: fakeDfs(), databaseId: DB }), /missing the column "KD"/);
});

test('apply: writes values first, status last in its own call; appends to Note', async () => {
  const dfs = fakeDfs({ us: { 'beef stir fry': { sv: 5000, kd: 20 } }, au: { 'beef stir fry': { sv: 1, kd: 90 } }, click: { 'beef stir fry': [{ iso: 'US', sv: 9 }] } });
  const ps = [page('p1', 'Beef Stir Fry', { kd: 5, sv: 10, country: ['UK'], note: 'old note' })];
  const plan = await buildPlan({ notion: fakeNotion(ps), dfs, databaseId: DB });
  const notion = fakeNotion(ps);
  const results = await applyPlan({ notion, plan, databaseId: DB });
  assert.equal(results[0].result, 'Written: In Review');
  assert.equal(notion.writes.length, 2);
  const [first, second] = notion.writes.map((w) => w.properties);
  assert.deepEqual([first.KD, first.SV], [{ number: 20 }, { number: 5000 }]);
  assert.deepEqual(first['Country (Ahref)'], { multi_select: [{ name: 'USA' }] });
  assert.equal(first.Note.rich_text.length, 2); // old note kept, new line appended
  assert.match(first.Note.rich_text[1].text.content, /^\nPrevious values/);
  assert.deepEqual(second, { 'Keyword Status': { select: { name: 'In Review' } } });
});

test('apply: skips rows no longer in AI Processing; refuses a plan for another table', async () => {
  const ps = [page('p1', 'beef stir fry')];
  const plan = await buildPlan({ notion: fakeNotion(ps), dfs: fakeDfs({ us: { 'beef stir fry': { sv: 5000, kd: 20 } }, click: {} }), databaseId: DB });
  const moved = fakeNotion([{ ...ps[0], properties: { ...ps[0].properties, 'Keyword Status': { select: { name: 'Approved' } } } }]);
  const results = await applyPlan({ notion: moved, plan, databaseId: DB });
  assert.match(results[0].result, /no longer AI Processing/);
  assert.equal(moved.writes.length, 0);
  await assert.rejects(applyPlan({ notion: moved, plan, databaseId: 'b'.repeat(32) }), /different Notion table/);
});

test('apply: a failing row stays in AI Processing (status never written) and the run continues', async () => {
  const ps = [page('p1', 'beef stir fry'), page('p2', 'chicken pie')];
  const dfs = fakeDfs({ us: { 'beef stir fry': { sv: 5000, kd: 20 }, 'chicken pie': { sv: 3000, kd: 10 } }, click: {} });
  const plan = await buildPlan({ notion: fakeNotion(ps), dfs, databaseId: DB });
  const notion = fakeNotion(ps);
  const orig = notion.updatePage;
  notion.updatePage = async (id, props) => { if (id === 'p1' && props.KD) throw new Error('Notion 500'); return orig(id, props); };
  const results = await applyPlan({ notion, plan, databaseId: DB });
  assert.match(results.find((r) => r.pageId === 'p1').result, /^Failed: Notion 500/);
  assert.equal(results.find((r) => r.pageId === 'p2').result, 'Written: In Review');
  assert.ok(!notion.writes.some((w) => w.id === 'p1' && w.properties['Keyword Status']));
});
