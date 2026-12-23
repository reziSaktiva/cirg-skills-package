// The keyword record (ADR 0023): output/keywords-research.md is the index, one line per keyword, the latest outcome wins.
// Each approved keyword also gets projects/<recipe>/keyword.md with its full row (passing countries, trending month,
// related keywords). readResults merges the two, so callers see one row per keyword with every column.
import fs from 'node:fs';
import path from 'node:path';
import { normalizeKeyword, cleanIdeas, mergeRelated, splitRelated, joinRelated } from './rules.mjs';
import { KEYWORD_INDEX, projectPath, slugify } from '../paths.mjs';

export const RESULT_FILE = KEYWORD_INDEX;
export const COLUMNS = ['keyword', 'outcome', 'checked_on', 'country', 'sv', 'kd', 'passing_countries', 'trending_month', 'related_keywords'];
const LABELS = { keyword: 'keyword', outcome: 'status', checked_on: 'checked on', country: 'country', sv: 'SV', kd: 'KD', passing_countries: 'passing countries', trending_month: 'trending month', related_keywords: 'related keywords' };
const INDEX_COLUMNS = ['keyword', 'outcome', 'checked_on', 'country', 'sv', 'kd', 'trending_month'];
const byLabel = Object.fromEntries(Object.entries(LABELS).map(([c, l]) => [l, c]));

/** The recipe folder of a focus keyword: its slug, the same name in footage/, projects/ and output/. */
export const recipeOf = (keyword) => slugify(normalizeKeyword(keyword));
export const keywordFile = (keyword) => projectPath(recipeOf(keyword), 'keyword.md');
export const OUTCOME = {
  approved: 'approved',
  rejected: 'rejected', // passed the filter, the editor said no
  notPassed: 'did not pass filter',
  noData: 'no data',
  notCooking: 'not cooking',
  notCheckable: 'not checkable', // too long, too short or has a comma
};

const quote = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // Excel and Sheets would run it as a formula; readResults drops the prefix
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(rows, columns = COLUMNS) {
  return [columns.join(','), ...rows.map((r) => columns.map((c) => quote(r[c])).join(','))].join('\n') + '\n';
}

// Small CSV reader: quoted fields, doubled quotes, CRLF. Returns an array of arrays.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cur = '';
  let inQ = false;
  const s = String(text ?? '').replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQ) {
      if (ch === '"' && s[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
    } else cur += ch;
  }
  row.push(cur);
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

// Markdown tables. A cell's "|" is written as "\|" and read back; line breaks become spaces.
const mdCell = (v) => String(v ?? '').replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim();
export function mdTable(headers, rows) {
  return [`| ${headers.join(' | ')} |`, `| ${headers.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.map(mdCell).join(' | ')} |`)].join('\n') + '\n';
}
/** Every table row of a markdown text as an array of cells, the separator row left out. */
export function readMdTable(text) {
  return String(text ?? '').split(/\r?\n/)
    .filter((l) => l.trim().startsWith('|'))
    .map((l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|')))
    .filter((cells) => !cells.every((c) => /^:?-{3,}:?$/.test(c)));
}

const INDEX_INTRO = '# Keyword research\n\nEvery keyword you have checked, one line each, with its US trending month; the latest check wins. Approved keywords have their full row (passing countries, trending month, related keywords) in `projects/<recipe>/keyword.md`. The agent reads this file to tell you when a keyword was checked before, so keep the table as it is.\n\n';

function readIndex(cwd) {
  const file = path.join(cwd, RESULT_FILE);
  if (!fs.existsSync(file)) return [];
  const [head, ...body] = readMdTable(fs.readFileSync(file, 'utf8'));
  if (!head) return [];
  const cols = head.map((h) => byLabel[h] ?? null);
  return body.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i] ?? '']).filter(([c]) => c)));
}

function readDetail(cwd, keyword) {
  const file = path.join(cwd, keywordFile(keyword));
  if (!fs.existsSync(file)) return null;
  const pairs = readMdTable(fs.readFileSync(file, 'utf8')).slice(1);
  return Object.fromEntries(pairs.map(([label, value]) => [byLabel[label], value ?? '']).filter(([c]) => c));
}

/** One row per keyword with every column: the index line, plus the details from keyword.md when the keyword has one. */
export function readResults(cwd) {
  return readIndex(cwd).map((r) => {
    const detail = readDetail(cwd, r.keyword) ?? {};
    return Object.fromEntries(COLUMNS.map((c) => [c, (INDEX_COLUMNS.includes(c) ? r[c] || (c === 'trending_month' ? detail[c] : '') : detail[c]) ?? '']));
  });
}

function writeIndex(cwd, rows) {
  const file = path.join(cwd, RESULT_FILE);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const body = rows.map((r) => [...INDEX_COLUMNS.map((c) => r[c]), r.outcome === OUTCOME.approved ? `projects/${recipeOf(r.keyword)}/` : '']);
  fs.writeFileSync(file, INDEX_INTRO + mdTable([...INDEX_COLUMNS.map((c) => LABELS[c]), 'recipe folder'], body));
}

function writeDetail(cwd, row) {
  const file = path.join(cwd, keywordFile(row.keyword));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const intro = `# ${row.keyword}\n\nThe focus keyword of this recipe folder, as last checked. The keyword research skill updates this file; the full list of checked keywords is in \`output/keywords-research.md\`.\n\n`;
  fs.writeFileSync(file, intro + mdTable(['field', 'value'], COLUMNS.map((c) => [LABELS[c], row[c]])));
}

// Insert or replace by normalized keyword. Returns the number of rows replaced. Approved keywords get (or update)
// projects/<recipe>/keyword.md; other outcomes are only a line in the index.
export function saveResults(cwd, newRows) {
  const byKey = new Map(readResults(cwd).map((r) => [normalizeKeyword(r.keyword), r]));
  let replaced = 0;
  const approved = [];
  for (const r of newRows) {
    const k = normalizeKeyword(r.keyword);
    if (byKey.has(k)) replaced++;
    // A re-check of a keyword keeps the related keywords already saved for it.
    const kept = byKey.get(k)?.related_keywords ?? '';
    const row = Object.fromEntries(COLUMNS.map((c) => [c, r[c] ?? (c === 'related_keywords' ? kept : '')]));
    byKey.set(k, row);
    if (row.outcome === OUTCOME.approved) approved.push(row);
  }
  writeIndex(cwd, [...byKey.values()]);
  for (const row of approved) writeDetail(cwd, row);
  return replaced;
}

// Save the related keywords the editor picked into each approved focus keyword's projects/<recipe>/keyword.md.
// picks: { "<focus keyword>": ["idea", ...] }. Same rule as Notion: a row that already has related keywords is not
// touched until the editor chose add or replace (mode); without a mode nothing is written and needsChoice lists them.
export function saveRelatedInResults(cwd, picks, mode) {
  const rows = readResults(cwd);
  const byKey = new Map(rows.map((r) => [normalizeKeyword(r.keyword), r]));
  const plan = Object.entries(picks).map(([seed, ideas]) => ({ seed, want: cleanIdeas(seed, ideas), row: byKey.get(normalizeKeyword(seed)) }));
  const needsChoice = plan.filter((p) => p.row && splitRelated(p.row.related_keywords).length && p.want.length && !mode)
    .map((p) => ({ keyword: p.seed, saved: splitRelated(p.row.related_keywords), picked: p.want }));
  if (needsChoice.length) return { needsChoice, results: [] };
  const results = [];
  for (const { seed, want, row } of plan) {
    if (!row) { results.push({ keyword: seed, result: 'Not in the keyword research file. Check the focus keyword first.' }); continue; }
    if (row.outcome !== OUTCOME.approved) { results.push({ keyword: seed, result: `Not approved (${row.outcome}). Related keywords are kept only for approved keywords.` }); continue; }
    if (!want.length) { results.push({ keyword: seed, result: 'Nothing to save' }); continue; }
    const saved = splitRelated(row.related_keywords);
    const next = mergeRelated(saved, want, mode);
    if (joinRelated(next) === joinRelated(saved)) { results.push({ keyword: seed, result: 'Unchanged', related: next }); continue; }
    row.related_keywords = joinRelated(next);
    writeDetail(cwd, row);
    results.push({ keyword: seed, result: saved.length ? (mode === 'replace' ? 'Replaced' : 'Added') : 'Saved', related: next, file: keywordFile(seed).split(path.sep).join('/') });
  }
  return { needsChoice: [], results };
}

// Keywords in `keywords` that already have a row, with that row's outcome and date.
export function findChecked(cwd, keywords) {
  const known = new Map(readResults(cwd).map((r) => [normalizeKeyword(r.keyword), r]));
  return keywords.map((k) => {
    const hit = known.get(normalizeKeyword(k));
    return { keyword: k, checked: hit ? { outcome: hit.outcome, checkedOn: hit.checked_on } : null };
  });
}

// Reads the editor's keyword list: one keyword per line, or a CSV that starts with a "keyword" header row (then the first column).
// A line with a comma and no header is one keyword, never split: it is reported as not checkable.
export function readKeywordList(text) {
  const lines = String(text ?? '').split(/\r?\n/);
  const first = lines.find((l) => l.trim()) ?? '';
  const header = first.split(',')[0].trim().replace(/^"|"$/g, '').toLowerCase();
  const isCsv = first.includes(',') && /^(focus )?keywords?$/.test(header);
  const rows = isCsv ? parseCsv(text) : lines.map((l) => [l]);
  const out = [];
  const seen = new Set();
  let firstRow = true; // the header, when there is one, is the first non-empty row
  for (const r of rows) {
    const k = normalizeKeyword((r[0] ?? '').trim().replace(/^"(.*)"$/, '$1'));
    if (!k) continue;
    const isHeader = firstRow && /^(focus )?keywords?$/.test(k);
    firstRow = false;
    if (isHeader) continue;
    if (!seen.has(k)) { seen.add(k); out.push(k); }
  }
  return out;
}
