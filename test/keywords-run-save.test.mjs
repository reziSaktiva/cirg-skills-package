import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildRun, splitBatch } from '../src/keywords/run.mjs';
import { buildRows, approvedRows, pushToNotion } from '../src/keywords/save.mjs';
import { readKeywordList, saveResults, readResults, findChecked, parseCsv, toCsv } from '../src/keywords/results.mjs';

const hist = [{ date: '2026-02-01', volume: 100 }, { date: '2026-10-01', volume: 900 }];
// Fake Ahrefs: per country, per keyword.
const DATA = {
  US: { 'beef stew': { sv: 5000, kd: 20, history: hist }, 'hard one': { sv: 9000, kd: 60, history: [] } },
  GB: { 'uk only': { sv: 2000, kd: 10, history: hist } },
};
const fakeAhrefs = () => ({
  calls: [],
  async overview(keywords, iso) {
    this.calls.push(iso);
    return { ok: true, byKeyword: new Map(keywords.map((k) => [k, DATA[iso]?.[k] ?? { sv: null, kd: null, history: [] }])) };
  },
});

test('splitBatch: dedupes, drops unsendable, caps at 25', () => {
  const many = Array.from({ length: 30 }, (_, i) => `keyword number ${i}`);
  const r = splitBatch(['Beef Stew', 'beef  stew', 'a,b', ...many]);
  assert.equal(r.batch.length, 25);
  assert.deepEqual(r.notCheckable, ['a,b']);
  assert.equal(r.waiting.length, 6);
});

test('buildRun: one call per country, filter, rank, trending month', async () => {
  const ahrefs = fakeAhrefs();
  const run = await buildRun({ ahrefs, keywords: ['hard one', 'uk only', 'beef stew', 'no such'], now: new Date('2026-12-09T00:00:00Z') });
  assert.deepEqual(ahrefs.calls, ['US', 'CA', 'AU', 'GB', 'NZ']);
  assert.deepEqual(run.rows.map((r) => [r.keyword, r.result]), [['beef stew', 'passed'], ['uk only', 'passed'], ['hard one', 'notPassed'], ['no such', 'noData']]);
  assert.equal(run.rows[0].trendingMonth, 'October');
  assert.equal(run.rows[1].best.name, 'UK');
});

test('buildRun: a failed call stops the run with a clear message', async () => {
  const ahrefs = { async overview() { return { ok: false, reason: 'status 500' }; } };
  await assert.rejects(buildRun({ ahrefs, keywords: ['beef stew'] }), /Ahrefs data is missing for US/);
});

test('buildRows: approved vs rejected vs not passed vs not cooking', async () => {
  const run = await buildRun({ ahrefs: fakeAhrefs(), keywords: ['beef stew', 'uk only', 'hard one'] });
  const rows = buildRows({ run, decisions: { approved: ['Beef Stew'], notCooking: ['car tires'] }, now: new Date('2026-12-09T00:00:00Z') });
  const by = Object.fromEntries(rows.map((r) => [r.keyword, r.outcome]));
  assert.deepEqual(by, { 'beef stew': 'approved', 'uk only': 'rejected', 'hard one': 'did not pass filter', 'car tires': 'not cooking' });
  assert.deepEqual(approvedRows(run, { approved: ['beef stew'] }).map((r) => r.keyword), ['beef stew']);
});

test('keyword index: replace by keyword, find checked, approved keywords get a recipe folder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-kw-'));
  saveResults(dir, [{ keyword: 'beef stew', outcome: 'approved', checked_on: '2026-12-01', sv: 5000 }, { keyword: 'a "quoted", one', outcome: 'rejected', checked_on: '2026-12-01' }]);
  const replaced = saveResults(dir, [{ keyword: 'Beef  Stew', outcome: 'rejected', checked_on: '2026-12-09', sv: 4000 }]);
  assert.equal(replaced, 1);
  const rows = readResults(dir);
  assert.equal(rows.length, 2);
  assert.equal(rows.find((r) => r.keyword === 'Beef  Stew' || r.keyword === 'beef stew').outcome, 'rejected');
  assert.ok(rows.some((r) => r.keyword === 'a "quoted", one'));
  const hit = findChecked(dir, ['beef stew', 'new one']);
  assert.equal(hit[0].checked.outcome, 'rejected');
  assert.equal(hit[1].checked, null);
  // The approved check made projects/beef-stew/keyword.md; the rejected re-check keeps it but the index wins.
  assert.ok(fs.existsSync(path.join(dir, 'projects', 'beef-stew', 'keyword.md')));
  assert.match(fs.readFileSync(path.join(dir, 'output', 'keywords-research.md'), 'utf8'), /\| keyword \| status \| checked on \| country \| SV \| KD \| trending month \| recipe folder \|/);
  assert.equal(fs.existsSync(path.join(dir, 'results')), false);
  assert.deepEqual(parseCsv(toCsv([{ keyword: 'x,y', outcome: 'z' }], ['keyword', 'outcome'])), [['keyword', 'outcome'], ['x,y', 'z']]);
});

test('readKeywordList: lines or CSV, header skipped, deduped', () => {
  assert.deepEqual(readKeywordList('Beef Stew\n\nbeef  stew\nchili\n'), ['beef stew', 'chili']);
  assert.deepEqual(readKeywordList('Focus Keyword,notes\nBeef Stew,x\n"a, b",y\n'), ['beef stew', 'a, b']);
  // no header: a comma never splits a keyword; it stays whole and is reported as not checkable
  assert.deepEqual(readKeywordList('beef stew\nfish, chips\n'), ['beef stew', 'fish, chips']);
});

test('pushToNotion: updates an existing Focus Keyword, creates a new one, only existing country options', async () => {
  const db = { properties: {
    'Focus Keyword': { type: 'title' }, KD: { type: 'number' }, SV: { type: 'number' }, Note: { type: 'rich_text' },
    'Country (Ahref)': { type: 'multi_select', multi_select: { options: [{ name: 'USA' }, { name: 'UK' }] } },
  } };
  const calls = [];
  const existing = { pageId: 'p1', keyword: 'beef stew', kd: 50, sv: 100, country: ['UK'], noteRich: [], note: '' };
  const notion = {
    getDatabase: async () => db,
    findByKeyword: async (_d, k) => (k === 'beef stew' ? [existing] : []),
    updatePage: async (id, props) => calls.push(['update', id, props]),
    createPage: async (_d, props) => calls.push(['create', props]),
  };
  const run = await buildRun({ ahrefs: fakeAhrefs(), keywords: ['beef stew', 'uk only'] });
  const rows = approvedRows(run, { approved: ['beef stew', 'uk only'] });
  const res = await pushToNotion({ notion, databaseId: 'a'.repeat(32), rows, now: new Date('2026-12-09T00:00:00Z') });
  assert.deepEqual(res.map((r) => r.result), ['Updated', 'Created']);
  assert.match(calls[0][2].Note.rich_text.at(-1).text.content, /Previous values: KD 50, SV 100, Country UK/);
  assert.deepEqual(calls[0][2]['Country (Ahref)'].multi_select, [{ name: 'USA' }]);
  assert.equal(calls[1][1]['Focus Keyword'].title[0].text.content, 'uk only');
  assert.equal('Keyword Status' in calls[0][2], false);
});

test('renderSummary: rows without numbers show blanks, never "undefined"', async () => {
  const { renderSummary } = await import('../src/keywords/save.mjs');
  const md = renderSummary({ counts: { checked: 0 } }, [{ keyword: 'car tires', outcome: 'not cooking', checked_on: '2026-12-09' }]);
  assert.equal(md.includes('undefined'), false);
});

test('keyword index: a "|" in a keyword is escaped in the table and read back unchanged', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-kw-'));
  saveResults(dir, [{ keyword: 'mac | cheese', outcome: 'approved', checked_on: '2026-12-09', sv: 10 }]);
  assert.match(fs.readFileSync(path.join(dir, 'output', 'keywords-research.md'), 'utf8'), /\| mac \\\| cheese \|/);
  assert.equal(readResults(dir)[0].keyword, 'mac | cheese');
  assert.equal(readResults(dir)[0].sv, '10');
});

test('readKeywordList: header after a blank line is skipped, quotes are stripped', () => {
  assert.deepEqual(readKeywordList('\nkeyword\n"beef stew"\n'), ['beef stew']);
});

test('pushToNotion: no Country note when no Country option exists to write', async () => {
  const db = { properties: { 'Focus Keyword': { type: 'title' }, KD: { type: 'number' }, SV: { type: 'number' }, Note: { type: 'rich_text' }, 'Country (Ahref)': { type: 'multi_select', multi_select: { options: [] } } } };
  const calls = [];
  const existing = { pageId: 'p1', keyword: 'beef stew', kd: 20, sv: 5000, country: ['UK'], noteRich: [], note: '' };
  const notion = { getDatabase: async () => db, findByKeyword: async () => [existing], updatePage: async (id, props) => calls.push(props), createPage: async () => {} };
  const run = await buildRun({ ahrefs: fakeAhrefs(), keywords: ['beef stew'] });
  await pushToNotion({ notion, databaseId: 'a'.repeat(32), rows: approvedRows(run, { approved: ['beef stew'] }) });
  assert.equal('Note' in calls[0], false);
});

import { buildRelated, renderRelated } from '../src/keywords/related.mjs';
import { relatedUnits, RELATED_LIMIT } from '../src/keywords/rules.mjs';

test('buildRelated: USA only, one call per seed, drops seeds, known and repeats', async () => {
  const calls = [];
  const ahrefs = {
    async relatedTerms(keyword, country, { limit }) {
      calls.push([keyword, country, limit]);
      return { ok: true, ideas: [
        { keyword: 'Beef Stew', sv: 9000, kd: 10 }, // the seed itself
        { keyword: 'slow cooker beef stew', sv: 5000, kd: 20 },
        { keyword: 'old idea', sv: 3000, kd: 5 }, // already in the results file
        { keyword: 'hard stew', sv: 8000, kd: 60 },
        { keyword: 'a,b', sv: 5000, kd: 5 }, // not sendable
        { keyword: 'slow cooker beef stew', sv: 5000, kd: 20 }, // repeat
      ] };
    },
  };
  const res = await buildRelated({ ahrefs, seeds: ['beef stew', 'Beef  stew'], known: new Set(['old idea']), now: new Date('2026-12-09T00:00:00Z') });
  assert.deepEqual(calls, [['beef stew', 'US', RELATED_LIMIT]]);
  assert.deepEqual(res.seeds[0].ideas.map((i) => [i.keyword, i.goodInUSA]), [['slow cooker beef stew', true], ['hard stew', false]]);
  assert.equal(res.estimatedUnits, relatedUnits(1));
  assert.match(renderRelated(res), /slow cooker beef stew \| 5000 \| 20 \| yes/);
});

test('buildRelated: at most 5 seeds, a failed call throws', async () => {
  const seeds = Array.from({ length: 7 }, (_, i) => `seed keyword ${i}`);
  const ok = { async relatedTerms() { return { ok: true, ideas: [] }; } };
  const res = await buildRelated({ ahrefs: ok, seeds });
  assert.equal(res.seeds.length, 5);
  assert.equal(res.skippedSeeds.length, 2);
  const bad = { async relatedTerms() { return { ok: false, reason: 'status 500' }; } };
  await assert.rejects(buildRelated({ ahrefs: bad, seeds: ['one seed'] }), /related keywords are missing/);
});

import { fromAhrefsData } from '../src/ahrefs-data.mjs';
import keywordsCommand from '../src/commands/keywords.mjs';

test('fromAhrefsData: reads MCP results, lowercases, keeps missing numbers as null', async () => {
  const a = fromAhrefsData({
    overview: { US: { keywords: [{ keyword: 'Beef Stew', volume: 4000, difficulty: 12, volume_monthly_history: [{ date: '2026-01-01', volume: 5 }] }, { volume: 1 }] } },
    related: { 'Beef Stew': [{ keyword: 'Beef Stew Recipe', volume: 4000, difficulty: 12 }, { volume: 1 }, { keyword: 'no numbers' }] },
  });
  const o = await a.overview(['beef stew'], 'US');
  assert.deepEqual(o.byKeyword.get('beef stew'), { sv: 4000, kd: 12, history: [{ date: '2026-01-01', volume: 5 }] });
  assert.equal((await a.overview(['beef stew'], 'CA')).ok, false);
  const r = await a.relatedTerms('beef stew', 'US', { limit: 20 });
  assert.deepEqual(r.ideas, [{ keyword: 'beef stew recipe', sv: 4000, kd: 12 }, { keyword: 'no numbers', sv: null, kd: null }]);
  assert.equal((await a.relatedTerms('other', 'US', {})).ok, false);
});

test('buildRelated: an idea shows under every seed; a failure hands back finished seeds', async () => {
  const ahrefs = { async relatedTerms(seed) { return seed === 'third seed' ? { ok: false, reason: 'status 500' } : { ok: true, ideas: [{ keyword: 'shared idea', sv: 2000, kd: 10 }] }; } };
  const res = await buildRelated({ ahrefs, seeds: ['first seed', 'second seed'] });
  assert.deepEqual(res.seeds.map((s) => s.ideas.length), [1, 1]);
  await assert.rejects(buildRelated({ ahrefs, seeds: ['first seed', 'third seed'] }), (e) => e.partial.length === 1 && e.partial[0].seed === 'first seed');
});

test('keywords related-estimate and related: exit codes and no-seed case', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-rel-'));
  const quiet = async (args) => { const log = console.log; console.log = () => {}; try { return await keywordsCommand({ args, cwd: dir }); } finally { console.log = log; } };
  fs.writeFileSync(path.join(dir, 'ok.txt'), 'beef stew\nchicken curry\n');
  fs.writeFileSync(path.join(dir, 'bad.txt'), 'a,b\n');
  assert.equal(await quiet(['related-estimate', 'ok.txt']), 0);
  assert.equal(await quiet(['related-estimate', 'bad.txt']), 3);
  assert.equal(await quiet(['related', 'bad.txt']), 3); // no Ahrefs call, no files
  assert.equal(fs.existsSync(path.join(dir, 'projects')), false);
});

test('buildRun: a keyword missing from a country result stops the run', async () => {
  const ahrefs = { async overview(_k, iso) { return { ok: true, byKeyword: new Map(iso === 'US' ? [] : [['beef stew', { sv: 1, kd: 1, history: [] }]]) }; } };
  await assert.rejects(buildRun({ ahrefs, keywords: ['beef stew'] }), /returned no row for US: beef stew/);
});

test('keywords run and save: one run folder in projects/keyword-research/, the index in output/, approved recipe folders', async () => {
  const { COUNTRIES } = await import('../src/keywords/rules.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-kwrun-'));
  const runDir = path.join(dir, 'projects', 'keyword-research', '20261214-0900');
  fs.mkdirSync(runDir, { recursive: true });
  fs.writeFileSync(path.join(runDir, 'input.txt'), 'beef stew\n');
  const row = { keyword: 'beef stew', volume: 4000, difficulty: 5, volume_monthly_history: [] };
  fs.writeFileSync(path.join(runDir, 'ahrefs.json'), JSON.stringify({ overview: Object.fromEntries(COUNTRIES.map((c) => [c.iso, { keywords: [row] }])) }));
  const quiet = async (args) => { const log = console.log; let out = ''; console.log = (s) => { out += s; }; try { return { code: await keywordsCommand({ args, cwd: dir }), out: JSON.parse(out) }; } finally { console.log = log; } };
  const run = await quiet(['run', 'projects/keyword-research/20261214-0900/input.txt', 'projects/keyword-research/20261214-0900/ahrefs.json']);
  assert.equal(run.code, 0);
  assert.equal(run.out.runFile.split(path.sep).join('/'), 'projects/keyword-research/20261214-0900/run.json');
  fs.writeFileSync(path.join(runDir, 'decisions.json'), JSON.stringify({ approved: ['beef stew'] }));
  const saved = await quiet(['save', run.out.runFile, 'projects/keyword-research/20261214-0900/decisions.json']);
  assert.equal(saved.code, 0);
  assert.ok(fs.existsSync(path.join(runDir, 'run-summary.md')));
  assert.ok(fs.existsSync(path.join(dir, 'output', 'keywords-research.md')));
  assert.equal(saved.out.approved, 1);
  assert.deepEqual(saved.out.recipeFolders, ['projects/beef-stew/keyword.md']);
  assert.ok(fs.existsSync(path.join(dir, 'projects', 'beef-stew', 'keyword.md')));
  assert.equal(fs.existsSync(path.join(dir, 'results')), false);
});
