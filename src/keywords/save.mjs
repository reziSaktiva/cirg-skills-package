// Turns a run plus the editor's decisions into result-file rows, and pushes approved keywords to Notion.
import { OUTCOME } from './results.mjs';
import { COLUMNS, checkSchema, optionNames } from '../notion.mjs';
import { normalizeKeyword } from './rules.mjs';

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
  const results = [];
  for (const r of rows) {
    const res = { keyword: r.keyword };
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
        await notion.updatePage(existing.pageId, props);
        results.push({ ...res, result: 'Updated', skippedCountries: skipped });
      } else {
        props[COLUMNS.keyword[0]] = { title: [text(r.keyword)] };
        await notion.createPage(databaseId, props);
        results.push({ ...res, result: 'Created', skippedCountries: skipped });
      }
    } catch (e) {
      results.push({ ...res, result: `Failed: ${e.message}. Run the Notion step again to retry.` });
    }
  }
  return results;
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
