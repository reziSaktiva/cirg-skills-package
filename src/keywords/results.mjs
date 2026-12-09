// The cumulative result file: one row per keyword, the latest outcome wins.
import fs from 'node:fs';
import path from 'node:path';
import { normalizeKeyword, cleanIdeas, mergeRelated, splitRelated, joinRelated } from './rules.mjs';

export const RESULT_FILE = path.join('results', 'keywords', 'keyword-results.csv');
export const COLUMNS = ['keyword', 'outcome', 'checked_on', 'country', 'sv', 'kd', 'passing_countries', 'trending_month', 'related_keywords'];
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

export function readResults(cwd) {
  const file = path.join(cwd, RESULT_FILE);
  if (!fs.existsSync(file)) return [];
  const [head, ...body] = parseCsv(fs.readFileSync(file, 'utf8'));
  if (!head) return [];
  const unquote = (v) => (/^'[=+\-@\t\r]/.test(v ?? '') ? v.slice(1) : v ?? '');
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, unquote(r[i])])));
}

// Insert or replace by normalized keyword. Returns the number of rows replaced.
export function saveResults(cwd, newRows) {
  const file = path.join(cwd, RESULT_FILE);
  const byKey = new Map(readResults(cwd).map((r) => [normalizeKeyword(r.keyword), r]));
  let replaced = 0;
  for (const r of newRows) {
    const k = normalizeKeyword(r.keyword);
    if (byKey.has(k)) replaced++;
    // A re-check of a keyword keeps the related keywords already saved for it.
    const kept = byKey.get(k)?.related_keywords ?? '';
    byKey.set(k, Object.fromEntries(COLUMNS.map((c) => [c, r[c] ?? (c === 'related_keywords' ? kept : '')])));
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, toCsv([...byKey.values()]));
  return replaced;
}

// Save the related keywords the editor picked into each focus keyword's row (column related_keywords).
// picks: { "<focus keyword>": ["idea", ...] }. Same rule as Notion: a row that already has related keywords is not
// touched until the editor chose add or replace (mode); without a mode nothing is written and needsChoice lists them.
export function saveRelatedInResults(cwd, picks, mode) {
  const file = path.join(cwd, RESULT_FILE);
  const rows = readResults(cwd);
  const byKey = new Map(rows.map((r) => [normalizeKeyword(r.keyword), r]));
  const plan = Object.entries(picks).map(([seed, ideas]) => ({ seed, want: cleanIdeas(seed, ideas), row: byKey.get(normalizeKeyword(seed)) }));
  const needsChoice = plan.filter((p) => p.row && splitRelated(p.row.related_keywords).length && p.want.length && !mode)
    .map((p) => ({ keyword: p.seed, saved: splitRelated(p.row.related_keywords), picked: p.want }));
  if (needsChoice.length) return { needsChoice, results: [] };
  const results = [];
  for (const { seed, want, row } of plan) {
    if (!row) { results.push({ keyword: seed, result: 'Not in the results file. Check the focus keyword first.' }); continue; }
    if (!want.length) { results.push({ keyword: seed, result: 'Nothing to save' }); continue; }
    const saved = splitRelated(row.related_keywords);
    const next = mergeRelated(saved, want, mode);
    if (joinRelated(next) === joinRelated(saved)) { results.push({ keyword: seed, result: 'Unchanged', related: next }); continue; }
    row.related_keywords = joinRelated(next);
    results.push({ keyword: seed, result: saved.length ? (mode === 'replace' ? 'Replaced' : 'Added') : 'Saved', related: next });
  }
  if (results.some((r) => ['Saved', 'Added', 'Replaced'].includes(r.result))) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, toCsv(rows.map((r) => Object.fromEntries(COLUMNS.map((c) => [c, r[c] ?? ''])))));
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
