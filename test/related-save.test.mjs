import test from 'node:test';
import assert from 'node:assert/strict';
import { saveRelated } from '../src/keywords/save.mjs';
import { relatedColumnProblem, splitRelated, parseRow } from '../src/notion.mjs';

const DB = 'a'.repeat(32);
const db = (extra = {}) => ({ properties: { 'Focus Keyword': { type: 'title' }, KD: { type: 'number' }, SV: { type: 'number' }, Note: { type: 'rich_text' }, 'Related Keywords': { type: 'rich_text' }, ...extra } });
const row = (keyword, related = [], note = '') => ({ pageId: 'p-' + keyword, keyword, related, note, noteRich: note ? [{ type: 'text', text: { content: note } }] : [] });
function fakeNotion({ rows = [], database = db() } = {}) {
  const updates = [];
  return {
    updates,
    getDatabase: async () => database,
    findByKeyword: async (_id, kw) => rows.filter((r) => r.keyword === kw),
    updatePage: async (id, props) => updates.push({ id, props }),
  };
}
const cell = (u) => u.props['Related Keywords'].rich_text[0].text.content;

test('relatedColumnProblem: missing and wrong type are explained, the right column is fine', () => {
  assert.match(relatedColumnProblem({ properties: {} }), /missing the column "Related Keywords"/);
  assert.match(relatedColumnProblem(db({ 'Related Keywords': { type: 'multi_select' } })), /must be type text \(it is multi_select\)/);
  assert.equal(relatedColumnProblem(db()), null);
});

test('splitRelated and parseRow: a comma-separated cell becomes a list without blanks or repeats', () => {
  assert.deepEqual(splitRelated('a b, c d,, a b'), ['a b', 'c d']);
  const page = { id: 'x', properties: { 'Focus Keyword': { title: [{ plain_text: 'beef stew' }] }, 'Related Keywords': { rich_text: [{ plain_text: 'slow cooker beef stew, easy beef stew' }] } } };
  assert.deepEqual(parseRow(page).related, ['slow cooker beef stew', 'easy beef stew']);
  assert.deepEqual(parseRow({ id: 'y', properties: {} }).related, []);
});

test('saveRelated: an empty cell is filled with the picks (cleaned, no seed, no repeats), no choice needed', async () => {
  const notion = fakeNotion({ rows: [row('beef stew')] });
  const res = await saveRelated({ notion, databaseId: DB, picks: { 'beef stew': ['Slow Cooker Beef Stew', 'slow cooker beef stew', 'beef stew', 'easy beef stew'] } });
  assert.deepEqual(res.needsChoice, []);
  assert.equal(res.results[0].result, 'Saved');
  assert.equal(cell(notion.updates[0]), 'slow cooker beef stew, easy beef stew');
  assert.equal('Note' in notion.updates[0].props, false);
});

test('saveRelated: a cell that already has keywords writes nothing until the editor chooses', async () => {
  const notion = fakeNotion({ rows: [row('beef stew', ['old idea'])] });
  const res = await saveRelated({ notion, databaseId: DB, picks: { 'beef stew': ['new idea'] } });
  assert.deepEqual(res.needsChoice, [{ keyword: 'beef stew', saved: ['old idea'], picked: ['new idea'] }]);
  assert.equal(notion.updates.length, 0);
});

test('saveRelated: add keeps the old and skips repeats; replace overwrites and notes what was there', async () => {
  const add = fakeNotion({ rows: [row('beef stew', ['old idea', 'shared'])] });
  const a = await saveRelated({ notion: add, databaseId: DB, picks: { 'beef stew': ['shared', 'new idea'] }, mode: 'add' });
  assert.equal(a.results[0].result, 'Added');
  assert.equal(cell(add.updates[0]), 'old idea, shared, new idea');

  const rep = fakeNotion({ rows: [row('beef stew', ['old idea'], 'earlier note')] });
  const r = await saveRelated({ notion: rep, databaseId: DB, picks: { 'beef stew': ['new idea'] }, mode: 'replace', now: new Date('2026-12-09T00:00:00Z') });
  assert.equal(r.results[0].result, 'Replaced');
  assert.equal(cell(rep.updates[0]), 'new idea');
  const note = rep.updates[0].props.Note.rich_text.map((t) => t.text.content).join('');
  assert.match(note, /Previous related keywords: old idea \(replaced 2026-12-09\)/);
  assert.match(note, /^earlier note/);
});

test('saveRelated: add with nothing new is Unchanged; a keyword not in Notion is reported, others still saved', async () => {
  const notion = fakeNotion({ rows: [row('beef stew', ['idea one']), row('chicken soup')] });
  const res = await saveRelated({ notion, databaseId: DB, picks: { 'beef stew': ['idea one'], 'chicken soup': ['idea two'], 'fish pie': ['idea three'] }, mode: 'add' });
  assert.deepEqual(res.results.map((r) => r.result.split('.')[0]), ['Unchanged', 'Saved', 'Not in Notion']);
  assert.equal(notion.updates.length, 1);
});

test('saveRelated: a table without the column fails before writing anything', async () => {
  const noColumn = { properties: { 'Focus Keyword': { type: 'title' } } };
  const notion = fakeNotion({ rows: [row('beef stew')], database: noColumn });
  await assert.rejects(saveRelated({ notion, databaseId: DB, picks: { 'beef stew': ['x'] } }), /missing the column "Related Keywords".*admin/);
  assert.equal(notion.updates.length, 0);
});

test('saveRelated: too many keywords for one cell is a failure for that keyword only', async () => {
  const many = Array.from({ length: 80 }, (_, i) => 'a related idea number ' + i + ' for beef');
  const notion = fakeNotion({ rows: [row('beef stew'), row('chicken soup')] });
  const res = await saveRelated({ notion, databaseId: DB, picks: { 'beef stew': many, 'chicken soup': ['ok idea'] } });
  assert.match(res.results[0].result, /^Failed: too many related keywords/);
  assert.equal(res.results[1].result, 'Saved');
});

// Results file
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { saveRelatedInResults, readResults, saveResults } from '../src/keywords/results.mjs';

const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-rel-'));
const approved = (keyword) => ({ keyword, outcome: 'approved', checked_on: '2026-12-09', sv: 5000, kd: 10 });

test('results file: related keywords are saved on the focus keyword row and read back', () => {
  const d = folder();
  saveResults(d, [approved('beef stew'), approved('chicken soup')]);
  const res = saveRelatedInResults(d, { 'beef stew': ['Slow Cooker Beef Stew', 'easy beef stew', 'beef stew'] });
  assert.equal(res.results[0].result, 'Saved');
  const rows = readResults(d);
  assert.equal(rows.find((r) => r.keyword === 'beef stew').related_keywords, 'slow cooker beef stew, easy beef stew');
  assert.equal(rows.find((r) => r.keyword === 'chicken soup').related_keywords, '');
  assert.match(fs.readFileSync(path.join(d, 'results/keywords/keyword-results.csv'), 'utf8'), /"slow cooker beef stew, easy beef stew"/);
});

test('results file: existing related keywords wait for add or replace, then follow it', () => {
  const d = folder();
  saveResults(d, [approved('beef stew')]);
  saveRelatedInResults(d, { 'beef stew': ['old idea'] });
  const ask = saveRelatedInResults(d, { 'beef stew': ['new idea'] });
  assert.deepEqual(ask.needsChoice, [{ keyword: 'beef stew', saved: ['old idea'], picked: ['new idea'] }]);
  assert.equal(readResults(d)[0].related_keywords, 'old idea');
  saveRelatedInResults(d, { 'beef stew': ['new idea'] }, 'add');
  assert.equal(readResults(d)[0].related_keywords, 'old idea, new idea');
  saveRelatedInResults(d, { 'beef stew': ['only idea'] }, 'replace');
  assert.equal(readResults(d)[0].related_keywords, 'only idea');
});

test('results file: a re-check of the keyword keeps its related keywords; an unknown keyword is reported', () => {
  const d = folder();
  saveResults(d, [approved('beef stew')]);
  saveRelatedInResults(d, { 'beef stew': ['slow cooker beef stew'] });
  saveResults(d, [{ ...approved('beef stew'), sv: 7000 }]);
  assert.equal(readResults(d)[0].related_keywords, 'slow cooker beef stew');
  assert.equal(readResults(d)[0].sv, '7000');
  const res = saveRelatedInResults(d, { 'fish pie': ['easy fish pie'] });
  assert.match(res.results[0].result, /^Not in the results file/);
});

test('results file: an old file without the column still reads and gains it on the next save', () => {
  const d = folder();
  fs.mkdirSync(path.join(d, 'results/keywords'), { recursive: true });
  fs.writeFileSync(path.join(d, 'results/keywords/keyword-results.csv'), 'keyword,outcome,checked_on,country,sv,kd,passing_countries,trending_month\nbeef stew,approved,2026-12-01,USA,5000,10,USA,March\n');
  assert.equal(readResults(d)[0].keyword, 'beef stew');
  saveRelatedInResults(d, { 'beef stew': ['easy beef stew'] });
  assert.equal(readResults(d)[0].related_keywords, 'easy beef stew');
  assert.match(fs.readFileSync(path.join(d, 'results/keywords/keyword-results.csv'), 'utf8').split('\n')[0], /,related_keywords$/);
});

import { mergeRelated } from '../src/keywords/rules.mjs';
import keywordsCommand from '../src/commands/keywords.mjs';

test('mergeRelated: add ignores case when looking for repeats, replace takes only the new ones', () => {
  assert.deepEqual(mergeRelated(['Easy Beef Stew', 'old idea'], ['easy beef stew', 'new idea'], 'add'), ['Easy Beef Stew', 'old idea', 'new idea']);
  assert.deepEqual(mergeRelated(['old idea'], ['new idea'], 'replace'), ['new idea']);
});

test('keywords related-save command: exit 0 on save, exit 4 when a choice is needed, usage error for a bad mode', async () => {
  const d = folder();
  saveResults(d, [approved('beef stew')]);
  const picks = (ideas) => { const f = path.join(d, 'picks.json'); fs.writeFileSync(f, JSON.stringify({ 'beef stew': ideas })); return f; };
  const run = async (...args) => {
    const lines = [];
    const log = console.log;
    console.log = (s) => lines.push(s);
    try { return { code: await keywordsCommand({ args, cwd: d }), out: JSON.parse(lines.join('')) }; } finally { console.log = log; }
  };
  const first = await run('related-save', picks(['easy beef stew']));
  assert.equal(first.code, 0);
  assert.equal(first.out.results[0].result, 'Saved');
  const ask = await run('related-save', picks(['beef stew with dumplings']));
  assert.equal(ask.code, 4);
  assert.equal(ask.out.needsChoice[0].saved[0], 'easy beef stew');
  assert.equal(readResults(d)[0].related_keywords, 'easy beef stew');
  const add = await run('related-save', picks(['beef stew with dumplings']), 'add');
  assert.equal(add.code, 0);
  assert.equal(readResults(d)[0].related_keywords, 'easy beef stew, beef stew with dumplings');
  await assert.rejects(run('related-save', picks(['x idea']), 'merge'), /Usage: cirg keywords/);
});
