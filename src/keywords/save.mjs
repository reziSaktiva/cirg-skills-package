// Turns a run plus the editor's decisions into result-file rows, and pushes approved keywords to Notion.
import { OUTCOME } from './results.mjs';
import { COLUMNS, RELATED_COLUMN, checkSchema, optionNames, relatedColumnProblem, joinRelated, TREND_COLUMN, trendColumnProblem } from '../notion.mjs';
import { normalizeKeyword, cleanIdeas, mergeRelated } from './rules.mjs';

const day = (d) => d.toISOString().slice(0, 10);

// decisions: { approved: [keyword], notCooking: [keyword] }. A keyword that passed but is not approved is "rejected".
export function buildRows({ run, decisions, now = new Date() }) {
  const approved = new Set((decisions.approved ?? []).map(normalizeKeyword));
  const checkedOn = day(now);
  const rows = run.rows.map((r) => {
    const outcome = r.result === 'passed' ? (approved.has(r.keyword) ? OUTCOME.approved : OUTCOME.rejected)
      : { notPassed: OUTCOME.notPassed, noData: OUTCOME.noData, notCheckable: OUTCOME.notCheckable }[r.result];
    return {
      keyword: r.keyword, outcome, checked_on: checkedOn,
      country: r.best?.name ?? '', sv: r.best?.sv ?? '', kd: r.best?.kd ?? '',
      passing_countries: r.passing.map((p) => p.name).join(' + '), trending_month: r.trendingMonth ?? '',
    };
  });
  for (const k of decisions.notCooking ?? []) rows.push({ keyword: normalizeKeyword(k), outcome: OUTCOME.notCooking, checked_on: checkedOn });
  return rows;
}

export function approvedRows(run, decisions) {
  const approved = new Set((decisions.approved ?? []).map(normalizeKeyword));
  return run.rows.filter((r) => r.result === 'passed' && approved.has(r.keyword));
}

const text = (content) => ({ type: 'text', text: { content } });

// One row per approved keyword: updated when the Focus Keyword exists, created when it does not.
export async function pushToNotion({ notion, databaseId, rows, now = new Date() }) {
  const db = await notion.getDatabase(databaseId);
  const problems = checkSchema(db);
  if (problems.length) throw new Error(`${problems.join(' ')} Ask the site admin to fix the table.`);
  const options = optionNames(db, COLUMNS.country[0]);
  const hasTrend = !trendColumnProblem(db);
  const results = [];
  for (const r of rows) {
    const res = { keyword: r.keyword };
    const trend = hasTrend && r.trendingMonth ? { rich_text: [text(r.trendingMonth)] } : null;
    try {
      const known = r.passing.map((p) => p.name).filter((n) => options.includes(n));
      const skipped = r.passing.map((p) => p.name).filter((n) => !options.includes(n));
      const props = { [COLUMNS.kd[0]]: { number: Math.round(r.best.kd) }, [COLUMNS.sv[0]]: { number: Math.round(r.best.sv) } };
      if (known.length) props[COLUMNS.country[0]] = { multi_select: known.map((name) => ({ name })) };
      const [existing] = await notion.findByKeyword(databaseId, r.keyword);
      if (existing) {
        const differs = existing.kd !== props[COLUMNS.kd[0]].number || existing.sv !== props[COLUMNS.sv[0]].number || (known.length > 0 && existing.country.join() !== known.join());
        if (differs) {
          const line = `Previous values: KD ${existing.kd ?? '-'}, SV ${existing.sv ?? '-'}, Country ${existing.country.join(' + ') || '-'} (replaced ${day(now)}).`;
          props[COLUMNS.note[0]] = { rich_text: [...existing.noteRich, text((existing.note ? '\n' : '') + line)] };
        }
        if (trend && existing.trend === '') props[TREND_COLUMN[0]] = trend;
        await notion.updatePage(existing.pageId, props);
        results.push({ ...res, result: 'Updated', skippedCountries: skipped });
      } else {
        props[COLUMNS.keyword[0]] = { title: [text(r.keyword)] };
        if (trend) props[TREND_COLUMN[0]] = trend;
        await notion.createPage(databaseId, props);
        results.push({ ...res, result: 'Created', skippedCountries: skipped });
      }
    } catch (e) {
      results.push({ ...res, result: `Failed: ${e.message}. Run the Notion step again to retry.` });
    }
  }
  return results;
}

// Keywords that failed the filter but may already have a Notion row.
export const trendRows = (rows) => rows.filter((r) => r.result === 'notPassed' && r.trendingMonth);

// Fills only the empty "Google Trend" cell of those rows. Never creates a row or touches another cell.
export async function fillTrend({ notion, databaseId, rows }) {
  const problem = trendColumnProblem(await notion.getDatabase(databaseId));
  if (problem) throw new Error(`${problem} Ask the site admin to add it.`);
  const results = [];
  for (const r of trendRows(rows)) {
    const res = { keyword: r.keyword };
    try {
      const [row] = await notion.findByKeyword(databaseId, r.keyword);
      if (!row) results.push({ ...res, result: 'Not in Notion' });
      else if (row.trend !== '') results.push({ ...res, result: row.trend ? 'Already filled' : 'Failed: the Google Trend cell was not read' });
      else {
        await notion.updatePage(row.pageId, { [TREND_COLUMN[0]]: { rich_text: [text(r.trendingMonth)] } });
        results.push({ ...res, result: 'Filled' });
      }
    } catch (e) {
      results.push({ ...res, result: `Failed: ${e.message}. Run it again to retry.` });
    }
  }
  return results;
}

// Related keywords picked for focus keywords, saved into each focus keyword's "Related Keywords" cell.
// picks: { "<focus keyword>": ["idea", ...] }. mode: undefined | 'add' | 'replace'.
// A cell that already has keywords is never touched until the editor chose: without a mode nothing is written and
// the answer lists the cells that need a choice (needsChoice).
const MAX_CELL = 1900; // a Notion text value holds 2000 characters
export async function saveRelated({ notion, databaseId, picks, mode, now = new Date() }) {
  const db = await notion.getDatabase(databaseId);
  const problem = relatedColumnProblem(db);
  if (problem) throw new Error(`${problem} Ask the site admin to add it.`);
  const plan = [];
  for (const [seed, ideas] of Object.entries(picks)) {
    const want = cleanIdeas(seed, ideas);
    const [row] = await notion.findByKeyword(databaseId, seed);
    plan.push({ seed, want, row });
  }
  const needsChoice = plan.filter((p) => p.row?.related.length && p.want.length && !mode)
    .map((p) => ({ keyword: p.seed, saved: p.row.related, picked: p.want }));
  if (needsChoice.length) return { needsChoice, results: [] };
  const results = [];
  for (const { seed, want, row } of plan) {
    const res = { keyword: seed };
    try {
      if (!row) { results.push({ ...res, result: 'Not in Notion. Add the focus keyword to Notion first.' }); continue; }
      if (!want.length) { results.push({ ...res, result: 'Nothing to save' }); continue; }
      const next = mergeRelated(row.related, want, mode);
      const cell = joinRelated(next);
      if (cell === joinRelated(row.related)) { results.push({ ...res, result: 'Unchanged', related: next }); continue; }
      if (cell.length > MAX_CELL) { results.push({ ...res, result: `Failed: too many related keywords for one cell (${next.length}). Pick fewer.` }); continue; }
      const props = { [RELATED_COLUMN[0]]: { rich_text: [text(cell)] } };
      if (mode === 'replace' && row.related.length) {
        const line = `Previous related keywords: ${joinRelated(row.related)} (replaced ${day(now)}).`;
        props[COLUMNS.note[0]] = { rich_text: [...row.noteRich, text((row.note ? '\n' : '') + line)] };
      }
      await notion.updatePage(row.pageId, props);
      results.push({ ...res, result: row.related.length ? (mode === 'replace' ? 'Replaced' : 'Added') : 'Saved', related: next });
    } catch (e) {
      results.push({ ...res, result: `Failed: ${e.message}. Run it again to retry.` });
    }
  }
  return { needsChoice: [], results };
}

export function renderSummary(run, rows) {
  const approved = rows.filter((r) => r.outcome === OUTCOME.approved);
  const ranked = approved.map((r, i) => `| ${i + 1} | ${r.keyword} | ${r.sv} | ${r.kd} | ${r.passing_countries} | ${r.trending_month} |`);
  const others = rows.filter((r) => r.outcome !== OUTCOME.approved).map((r) => `| ${r.keyword} | ${r.outcome} | ${r.country ?? ''} | ${r.sv ?? ''} | ${r.kd ?? ''} |`);
  return [
    '# Keyword summary', '',
    `Checked ${run.counts.checked} keywords: ${approved.length} approved.`, '',
    '## Approved (best first: USA, biggest SV, lowest KD)', '',
    '| # | Focus Keyword | SV | KD | Passing countries | Trending month |', '| --- | --- | --- | --- | --- | --- |', ...(ranked.length ? ranked : ['| | none approved | | | | |']), '',
    '## Everything else', '',
    '| Focus Keyword | Outcome | Country | SV | KD |', '| --- | --- | --- | --- | --- |', ...(others.length ? others : ['| none | | | | |']), '',
  ].join('\n');
}
