import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from '../env.mjs';
import { createNotion, foundNotion, foundFormat, normalizeId, COLUMNS, RELATED_COLUMN, TREND_COLUMN } from '../notion.mjs';
import { fromAhrefsData } from '../ahrefs-data.mjs';
import { findChecked, readKeywordList, readResults, saveResults, saveRelatedInResults, keywordFile, RESULT_FILE } from '../keywords/results.mjs';
import { buildRun, renderRun, splitBatch } from '../keywords/run.mjs';
import { buildRelated, renderRelated } from '../keywords/related.mjs';
import { buildRows, approvedRows, pushToNotion, saveRelated, renderSummary, fillTrend, trendRows } from '../keywords/save.mjs';
import { estimateUnits, relatedUnits, historyRange, COUNTRIES, normalizeKeyword, sendable, MAX_RELATED_SEEDS, RELATED_LIMIT } from '../keywords/rules.mjs';
import { KEYWORD_RUNS, unix } from '../paths.mjs';

const USAGE = 'Usage: cirg keywords check <list> | estimate <list> | run <list> <ahrefs.json> | related-estimate <list> | related <list> <ahrefs.json> | save <run.json> <decisions.json> | notion <run.json> <decisions.json> | trend-notion <run.json> | related-save <picks.json> [add|replace] | related-notion <picks.json> [add|replace] | lookup <keyword>';

// Notion with a token (the CLI reads and writes), or through the agent's Notion MCP when there is no token: the agent
// reads the rows into a found file, the CLI decides every change from it, and the agent makes the writes.
function notionAccess(env) {
  if (!env.NOTION_KEYWORDS_DB) throw new Error('No Notion keywords table yet. Ask the editor for the link of the keywords table, then save it: npm run cirg:notion -- table <link>');
  return { token: env.NOTION_TOKEN || null, table: normalizeId(env.NOTION_KEYWORDS_DB) };
}
const tableUrl = (id) => `https://www.notion.so/${id}`;

// Exit 5 = nothing written: read these rows with your Notion tools, save them to foundFile, then run the same command with --found=<foundFile>.
function askToRead({ cwd, table, keywords, columns, foundFile }) {
  out({ via: 'notion-mcp', step: 'read', table: tableUrl(table), foundFile: unix(path.relative(cwd, foundFile)), keywords, format: foundFormat({ keywords, columns }) });
  return 5;
}
const readText = (cwd, f) => fs.readFileSync(path.resolve(cwd, f), 'utf8');
const readJson = (cwd, f) => JSON.parse(readText(cwd, f));
const readFound = (cwd, f) => {
  if (typeof f !== 'string') throw new Error('--found needs the path of the found file, written as --found=<foundFile> (put -- before the flags: npm run cirg:keywords -- notion <runFile> <decisions file> --found=<foundFile>)');
  return readJson(cwd, f);
};
const out = (o) => console.log(JSON.stringify(o, null, 2));
const stampOf = (iso) => iso.replace(/[-:]/g, '').replace('T', '-').slice(0, 15);

// One run's files live together in projects/keyword-research/<stamp>/: the agent saves the list and the Ahrefs data
// there, and the tool writes its files next to the Ahrefs file. An Ahrefs file kept elsewhere gets a new run folder.
function runDir(cwd, ahrefsFile, iso) {
  const root = path.resolve(cwd, KEYWORD_RUNS);
  const dir = path.dirname(path.resolve(cwd, ahrefsFile));
  const inside = path.relative(root, dir);
  const target = inside && !inside.startsWith('..') && !path.isAbsolute(inside) ? dir : path.join(root, stampOf(iso));
  fs.mkdirSync(target, { recursive: true });
  return target;
}

export default async function keywords({ args, flags = {}, cwd }) {
  const [sub, file, file2] = args;

  // Read one keyword's row from Notion (read only, spends nothing): its numbers and its related keywords.
  if (sub === 'lookup') {
    const keyword = args.slice(1).join(' ').trim();
    if (!keyword) throw new Error(USAGE);
    const { token, table } = notionAccess(loadEnv(cwd));
    // No token: the agent looks the row up itself with its Notion tools (exit 5, nothing read here).
    if (!token) { out({ via: 'notion-mcp', table: tableUrl(table), keyword, read: [COLUMNS.keyword, COLUMNS.sv, COLUMNS.kd, COLUMNS.country, COLUMNS.note, RELATED_COLUMN, TREND_COLUMN].map(([n]) => n) }); return 5; }
    const [row] = await createNotion({ token }).findByKeyword(table, keyword);
    if (!row) { out({ found: false, keyword }); return 3; }
    out({ found: true, keyword: row.keyword, sv: row.sv, kd: row.kd, country: row.country, note: row.note, related: row.related, trend: row.trend ?? '' });
    return 0;
  }

  // Which of these keywords are in the result file already? Costs nothing.
  if (sub === 'check') {
    if (!file) throw new Error(USAGE);
    const list = readKeywordList(readText(cwd, file));
    const { notCheckable } = splitBatch(list);
    out({ total: list.length, resultFile: RESULT_FILE, keywords: findChecked(cwd, list), notCheckable });
    return list.length ? 0 : 3; // 3 = the list was empty
  }

  // What a run would cost. Its own command, not a flag, because npm drops flags that do not follow `--`. Spends nothing.
  if (sub === 'estimate') {
    if (!file) throw new Error(USAGE);
    const list = readKeywordList(readText(cwd, file));
    if (!list.length) { out({ willCheck: 0 }); return 3; }
    const { batch, waiting, notCheckable } = splitBatch(list);
    // fetch = what the agent asks the Ahrefs MCP keywords-explorer overview tool, once per country, USA first.
    const range = historyRange(new Date());
    out({ willCheck: batch.length, waiting: waiting.length, notCheckable: notCheckable.length, estimatedUnits: estimateUnits(batch.length), spentUnits: 0, fetch: { keywords: batch, countries: COUNTRIES.map((c) => c.iso), select: 'keyword,volume,difficulty,volume_monthly_history', volume_monthly_date_from: range.from, volume_monthly_date_to: range.to } });
    return 0;
  }

  // Optional: what finding related keywords would cost. Spends nothing.
  if (sub === 'related-estimate') {
    if (!file) throw new Error(USAGE);
    const seeds = readKeywordList(readText(cwd, file)).map(normalizeKeyword).filter((k) => k && sendable(k));
    const unique = [...new Set(seeds)];
    out({ fetchSeeds: unique.slice(0, MAX_RELATED_SEEDS), country: 'US', limit: RELATED_LIMIT, order_by: 'volume:desc', select: 'keyword,volume,difficulty', willSearch: Math.min(unique.length, MAX_RELATED_SEEDS), notSearched: Math.max(0, unique.length - MAX_RELATED_SEEDS), ideasPerKeyword: RELATED_LIMIT, estimatedUnits: relatedUnits(Math.min(unique.length, MAX_RELATED_SEEDS)), spentUnits: 0 });
    return unique.length ? 0 : 3;
  }

  // Optional: ideas related to the given keywords, USA only. The agent already fetched them through the Ahrefs MCP (spent units)
  // and saved the results to <ahrefs.json>; this only reads them. Writes related.json and related.md next to it.
  if (sub === 'related') {
    if (!file) throw new Error(USAGE);
    const seeds = readKeywordList(readText(cwd, file));
    if (!seeds.map(normalizeKeyword).some((k) => k && sendable(k))) { out({ willSearch: 0 }); return 3; } // nothing can be searched
    if (!file2) throw new Error(USAGE);
    const known = new Set(readResults(cwd).map((r) => normalizeKeyword(r.keyword)));
    const dir = runDir(cwd, file2, new Date().toISOString());
    let res;
    try {
      res = await buildRelated({ ahrefs: fromAhrefsData(readJson(cwd, file2)), seeds, known });
    } catch (e) {
      if (e.partial?.length) { // keep what was already paid for, so a rerun only needs the rest
        const partialFile = path.join(dir, 'related-partial.md');
        fs.writeFileSync(partialFile, renderRelated({ seeds: e.partial }));
        e.message += ` Ideas for ${e.partial.map((s) => `"${s.seed}"`).join(', ')} were kept in ${path.relative(cwd, partialFile)}. Run it again with only the other keywords.`;
      } else {
        e.message += ' Nothing was saved; fetch the missing results through the Ahrefs MCP and run it again.';
      }
      throw e;
    }
    const jsonFile = path.join(dir, 'related.json');
    const tableFile = jsonFile.replace(/\.json$/, '.md');
    fs.writeFileSync(jsonFile, JSON.stringify(res, null, 2));
    fs.writeFileSync(tableFile, renderRelated(res));
    out({ file: path.relative(cwd, jsonFile), tableFile: path.relative(cwd, tableFile), estimatedUnits: res.estimatedUnits, skippedSeeds: res.skippedSeeds, ideas: res.seeds.map((s) => ({ seed: s.seed, count: s.ideas.length })) });
    return 0;
  }

  // Filter and rank the results the agent fetched through the Ahrefs MCP (this command makes no Ahrefs call).
  if (sub === 'run') {
    if (!file) throw new Error(USAGE);
    const list = readKeywordList(readText(cwd, file));
    if (!list.length) { out({ counts: { checked: 0 } }); return 3; }
    if (!file2) throw new Error(USAGE);
    const run = await buildRun({ ahrefs: fromAhrefsData(readJson(cwd, file2)), keywords: list });
    const runFile = path.join(runDir(cwd, file2, run.createdAt), 'run.json');
    const tableFile = runFile.replace(/\.json$/, '.md');
    fs.writeFileSync(runFile, JSON.stringify(run, null, 2));
    fs.writeFileSync(tableFile, renderRun(run));
    out({ runFile: path.relative(cwd, runFile), tableFile: path.relative(cwd, tableFile), counts: run.counts, estimatedUnits: run.estimatedUnits, waiting: run.waiting });
    return 0;
  }

  // Record every outcome in output/keywords-research.md (and projects/<recipe>/keyword.md for approved ones) and write
  // the summary table. Never touches Notion.
  if (sub === 'save') {
    if (!file || !file2) throw new Error(USAGE);
    const run = readJson(cwd, file);
    const rows = buildRows({ run, decisions: readJson(cwd, file2) });
    const replaced = saveResults(cwd, rows);
    const summaryFile = path.resolve(cwd, file).replace(/\.json$/, '-summary.md');
    fs.writeFileSync(summaryFile, renderSummary(run, rows));
    const approved = rows.filter((r) => r.outcome === 'approved');
    out({ resultFile: RESULT_FILE, summaryFile: path.relative(cwd, summaryFile), saved: rows.length, replaced, approved: approved.length, recipeFolders: approved.map((r) => keywordFile(r.keyword).split(path.sep).join('/')) });
    return 0;
  }

  // Put the approved keywords into Notion (create or update by Focus Keyword).
  if (sub === 'notion') {
    if (!file || !file2) throw new Error(USAGE);
    const { token, table } = notionAccess(loadEnv(cwd));
    const rows = approvedRows(readJson(cwd, file), readJson(cwd, file2));
    if (!token) {
      const foundFile = path.join(path.dirname(path.resolve(cwd, file)), 'notion-found.json');
      if (!flags.found) return askToRead({ cwd, table, keywords: rows.map((r) => r.keyword), columns: [...Object.values(COLUMNS), TREND_COLUMN], foundFile });
      const notion = foundNotion(readFound(cwd, flags.found));
      const results = await pushToNotion({ notion, databaseId: table, rows });
      // Nothing is written yet: the agent makes each write, then reports Created / Updated from `writes`.
      out({ via: 'notion-mcp', step: 'write', table: tableUrl(table), writes: notion.writes, results: results.map((r) => ({ ...r, result: r.result.startsWith('Failed') ? r.result : `To ${r.result === 'Created' ? 'create' : 'update'}` })) });
      return results.some((r) => r.result.startsWith('Failed')) ? 1 : 0;
    }
    const results = await pushToNotion({ notion: createNotion({ token }), databaseId: table, rows });
    out(results);
    return results.some((r) => r.result.startsWith('Failed')) ? 1 : 0;
  }

  // Fill the empty "Google Trend" cell of keywords that failed the filter and already have a row (after a yes).
  if (sub === 'trend-notion') {
    if (!file) throw new Error(USAGE);
    const { token, table } = notionAccess(loadEnv(cwd));
    const { rows } = readJson(cwd, file);
    const wanted = trendRows(rows).map((r) => r.keyword);
    if (!wanted.length) { out({ results: [] }); return 0; }
    let notion;
    if (token) notion = createNotion({ token });
    else {
      const foundFile = path.join(path.dirname(path.resolve(cwd, file)), 'notion-found-trend.json');
      if (!flags.found) return askToRead({ cwd, table, keywords: wanted, columns: [COLUMNS.keyword, TREND_COLUMN], foundFile });
      notion = foundNotion(readFound(cwd, flags.found));
    }
    const results = await fillTrend({ notion, databaseId: table, rows });
    out(token ? { results } : { via: 'notion-mcp', step: 'write', table: tableUrl(table), writes: notion.writes, results });
    return results.some((r) => r.result.startsWith('Failed')) ? 1 : 0;
  }

  // Save the related keywords the editor picked into the focus keyword's projects/<recipe>/keyword.md. Exit 4 = a row already has
  // related keywords: nothing was written; ask the editor "add or replace", then run again with add or replace.
  if (sub === 'related-save') {
    if (!file) throw new Error(USAGE);
    if (file2 && !['add', 'replace'].includes(file2)) throw new Error(USAGE);
    const res = saveRelatedInResults(cwd, readJson(cwd, file), file2);
    out({ resultFile: RESULT_FILE, ...res });
    return res.needsChoice.length ? 4 : 0;
  }

  // The same for the focus keyword's row in Notion (only after the editor said yes to Notion). Same exit 4.
  if (sub === 'related-notion') {
    if (!file) throw new Error(USAGE);
    if (file2 && !['add', 'replace'].includes(file2)) throw new Error(USAGE);
    const { token, table } = notionAccess(loadEnv(cwd));
    const picks = readJson(cwd, file);
    let notion;
    if (token) notion = createNotion({ token });
    else {
      const foundFile = path.join(path.dirname(path.resolve(cwd, file)), 'notion-found-related.json');
      if (!flags.found) return askToRead({ cwd, table, keywords: Object.keys(picks), columns: [COLUMNS.keyword, COLUMNS.note, RELATED_COLUMN], foundFile });
      notion = foundNotion(readFound(cwd, flags.found));
    }
    const res = await saveRelated({ notion, databaseId: table, picks, mode: file2 });
    out(token ? res : { via: 'notion-mcp', step: res.needsChoice.length ? 'choose' : 'write', table: tableUrl(table), writes: notion.writes, ...res });
    if (res.needsChoice.length) return 4;
    return res.results.some((r) => r.result.startsWith('Failed')) ? 1 : 0;
  }

  throw new Error(USAGE);
}
