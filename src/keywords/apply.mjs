import { COLUMNS, STATUS, checkSchema, optionNames, parseRow } from '../notion.mjs';

const text = (content) => ({ type: 'text', text: { content } });

// Writes exactly what the plan file says. The status is written last, in its own call,
// so a row that fails halfway stays in AI Processing and is picked up by the next run.
export async function applyPlan({ notion, plan, databaseId }) {
  if (plan?.version !== 1 || !Array.isArray(plan.rows)) throw new Error('This is not a cirg keyword plan file.');
  if (plan.databaseId !== databaseId) throw new Error('This plan was made for a different Notion table than the one in .env. Run the plan again.');
  const db = await notion.getDatabase(databaseId);
  const problems = checkSchema(db);
  if (problems.length) throw new Error(`${problems.join(' ')} Ask the site admin to fix the table.`);
  const countryOptions = optionNames(db, COLUMNS.country[0]);

  const results = [];
  for (const row of plan.rows) {
    const res = { pageId: row.pageId, keyword: row.keyword };
    if (row.action !== 'fill' && row.action !== 'reject') { results.push({ ...res, result: row.action === 'unchecked' ? 'Not checked: left in AI Processing' : 'Skipped' }); continue; }
    try {
      const current = parseRow(await notion.getPage(row.pageId));
      if (current.status !== STATUS.queue) { results.push({ ...res, result: 'Skipped: status is no longer AI Processing' }); continue; }
      const props = {};
      if (row.noteLine) props[COLUMNS.note[0]] = { rich_text: [...current.noteRich, text((current.note ? '\n' : '') + row.noteLine)] };
      if (row.action === 'fill') {
        props[COLUMNS.kd[0]] = { number: row.kd };
        props[COLUMNS.sv[0]] = { number: row.sv };
        const known = row.country.filter((c) => countryOptions.includes(c));
        if (known.length) props[COLUMNS.country[0]] = { multi_select: known.map((name) => ({ name })) };
      }
      if (Object.keys(props).length) await notion.updatePage(row.pageId, props);
      await notion.updatePage(row.pageId, { [COLUMNS.status[0]]: { select: { name: row.status } } });
      results.push({ ...res, result: `Written: ${row.status}` });
    } catch (e) {
      results.push({ ...res, result: `Failed: ${e.message}. The row stays in AI Processing; run again to retry.` });
    }
  }
  return results;
}
