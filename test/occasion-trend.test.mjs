import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildRun, renderRun } from '../src/keywords/run.mjs';
import { buildRows, approvedRows, pushToNotion, fillTrend } from '../src/keywords/save.mjs';
import { saveResults, readResults, RESULT_FILE } from '../src/keywords/results.mjs';
import { foundNotion, parseRow } from '../src/notion.mjs';
import keywords from '../src/commands/keywords.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-trend-'));
const ID = 'a'.repeat(32);
const peak = (month) => [{ date: '2026-02-01', volume: 100 }, { date: `2026-${month}-01`, volume: 900 }];
const DATA = {
  US: { 'christmas ham': { sv: 5000, kd: 20, history: peak('12') }, 'hard ham': { sv: 9000, kd: 60, history: peak('11') } },
  AU: { 'christmas ham': { sv: 5000, kd: 20, history: peak('06') }, 'au only': { sv: 2000, kd: 10, history: peak('06') } },
};
const ahrefs = { async overview(list, iso) { return { ok: true, byKeyword: new Map(list.map((k) => [k, DATA[iso]?.[k] ?? { sv: null, kd: null, history: [] }])) }; } };
const run = () => buildRun({ ahrefs, keywords: ['christmas ham', 'hard ham', 'au only'], now: new Date('2026-12-22T00:00:00Z') });
const month = (r, k) => r.rows.find((x) => x.keyword === k).trendingMonth;

const db = (extra = { 'Google Trend': { type: 'rich_text' } }) => ({ properties: {
  'Focus Keyword': { type: 'title' }, KD: { type: 'number' }, SV: { type: 'number' }, Note: { type: 'rich_text' },
  'Country (Ahref)': { type: 'multi_select', multi_select: { options: [{ name: 'USA' }, { name: 'Australia' }] } }, ...extra,
} });
const fakeNotion = (rows, schema = db()) => {
  const writes = [];
  return { writes,
    getDatabase: async () => schema,
    findByKeyword: async (_d, k) => (rows[k] ? [{ pageId: k, keyword: k, kd: 20, sv: 5000, country: ['USA', 'Australia'], noteRich: [], note: '', related: [], ...rows[k] }] : []),
    updatePage: async (id, props) => writes.push({ id, props }),
    createPage: async (_d, props) => writes.push({ id: null, props }),
  };
};
const trendOf = (w) => w.props['Google Trend']?.rich_text[0].text.content;

test('trending month is the US month name, for keywords that fail the filter too', async () => {
  const r = await run();
  assert.equal(month(r, 'christmas ham'), 'December');
  assert.equal(month(r, 'hard ham'), 'November');
  assert.equal(month(r, 'au only'), null, 'no US history, no US month');
  assert.match(renderRun(r), /Trending month \(USA\)/);
});

test('the index keeps the month of every checked keyword; old files without the column still read', async () => {
  const dir = tmp();
  saveResults(dir, buildRows({ run: await run(), decisions: { approved: ['christmas ham'] } }));
  const by = Object.fromEntries(readResults(dir).map((r) => [r.keyword, r.trending_month]));
  assert.equal(by['hard ham'], 'November');
  assert.equal(by['christmas ham'], 'December');
  const old = tmp();
  fs.mkdirSync(path.join(old, 'output'), { recursive: true });
  fs.writeFileSync(path.join(old, RESULT_FILE), '| keyword | status |\n| --- | --- |\n| beef stew | approved |\n');
  fs.mkdirSync(path.join(old, 'projects', 'beef-stew'), { recursive: true });
  fs.writeFileSync(path.join(old, 'projects', 'beef-stew', 'keyword.md'), '| field | value |\n| --- | --- |\n| trending month | 2026-10 |\n');
  assert.equal(readResults(old)[0].trending_month, '2026-10');
});

test('pushToNotion writes Google Trend on a new row and into an empty cell only', async () => {
  const rows = approvedRows(await run(), { approved: ['christmas ham', 'au only'] });
  const empty = fakeNotion({ 'christmas ham': { trend: '' } });
  await pushToNotion({ notion: empty, databaseId: ID, rows });
  assert.equal(trendOf(empty.writes[0]), 'December');
  assert.equal(empty.writes[1].props['Google Trend'], undefined, 'no month, no cell');
  for (const trend of ['Summer', undefined]) { // filled, or not read
    const n = fakeNotion({ 'christmas ham': { trend } });
    await pushToNotion({ notion: n, databaseId: ID, rows: rows.filter((r) => r.keyword === 'christmas ham') });
    assert.equal(n.writes[0].props['Google Trend'], undefined);
  }
  const fresh = fakeNotion({});
  await pushToNotion({ notion: fresh, databaseId: ID, rows });
  assert.equal(trendOf(fresh.writes.find((w) => w.props['Focus Keyword'].title[0].text.content === 'christmas ham')), 'December');
  const without = fakeNotion({}, db({}));
  const res = await pushToNotion({ notion: without, databaseId: ID, rows });
  assert.ok(res.every((r) => r.result === 'Created'), 'the column is optional');
  assert.ok(without.writes.every((w) => !('Google Trend' in w.props)));
});

test('fillTrend: only the empty cell of an existing row, only keywords that failed the filter, never a new row', async () => {
  const r = await run();
  const n = fakeNotion({ 'hard ham': { trend: '' }, 'christmas ham': { trend: '' } });
  const res = await fillTrend({ notion: n, databaseId: ID, rows: r.rows });
  assert.deepEqual(n.writes.map((w) => [w.id, Object.keys(w.props), trendOf(w)]), [['hard ham', ['Google Trend'], 'November']]);
  assert.deepEqual(res.map((x) => [x.keyword, x.result]), [['hard ham', 'Filled']]);
  assert.equal((await fillTrend({ notion: fakeNotion({}), databaseId: ID, rows: r.rows }))[0].result, 'Not in Notion');
  assert.equal((await fillTrend({ notion: fakeNotion({ 'hard ham': { trend: 'May' } }), databaseId: ID, rows: r.rows }))[0].result, 'Already filled');
  await assert.rejects(fillTrend({ notion: fakeNotion({}, db({})), databaseId: ID, rows: r.rows }), /Google Trend/);
});

test('Google Trend is read with the token and with the Notion sign-in', async () => {
  assert.equal(parseRow({ id: 'x', properties: { 'Google Trend': { rich_text: [{ plain_text: 'December' }] } } }).trend, 'December');
  assert.equal(parseRow({ id: 'x', properties: {} }).trend, undefined);
  const found = foundNotion({ columns: {}, rows: { a: { page: 'p', 'Google Trend': null }, b: { page: 'q' } } });
  assert.equal((await found.findByKeyword(ID, 'a'))[0].trend, '');
  assert.equal((await found.findByKeyword(ID, 'b'))[0].trend, undefined);
});

test('keywords trend-notion without a token: read first (exit 5), then one write', async () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, '.env'), `NOTION_KEYWORDS_DB=${ID}\n`);
  fs.writeFileSync(path.join(d, 'run.json'), JSON.stringify(await run()));
  const log = console.log; let printed = '';
  console.log = (s) => { printed = s; };
  try {
    assert.equal(await keywords({ args: ['trend-notion', 'run.json'], flags: {}, cwd: d }), 5);
    const first = JSON.parse(printed);
    assert.deepEqual(first.keywords, ['hard ham']);
    assert.ok('Google Trend' in first.format.columns);
    fs.writeFileSync(path.join(d, 'notion-found-trend.json'), JSON.stringify({ columns: { 'Focus Keyword': 'title', 'Google Trend': 'text' }, rows: { 'hard ham': { page: 'p1', 'Google Trend': '' } } }));
    assert.equal(await keywords({ args: ['trend-notion', 'run.json'], flags: { found: first.foundFile }, cwd: d }), 0);
    assert.deepEqual(JSON.parse(printed).writes, [{ keyword: 'hard ham', action: 'update', page: 'p1', set: { 'Google Trend': 'November' } }]);
  } finally { console.log = log; }
});
