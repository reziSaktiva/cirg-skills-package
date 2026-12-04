import { COLUMNS, STATUS, checkSchema, optionNames, parseRow } from '../notion.mjs';
import { MAX_ROWS, MAX_EXTRA_COUNTRY_CALLS, normalizeKeyword, sendable, pickKdSv, hasData, chooseCountries, tierAndScore, ISO_TO_NAME } from './rules.mjs';

const day = (d) => d.toISOString().slice(0, 10);

export async function buildPlan({ notion, dfs, databaseId, now = new Date() }) {
  const db = await notion.getDatabase(databaseId);
  const problems = checkSchema(db);
  if (problems.length) throw new Error(`${problems.join(' ')} Ask the site admin to fix the table.`);
  const countryOptions = optionNames(db, COLUMNS.country[0]);

  const { pages, hasMore } = await notion.queryQueue(databaseId, MAX_ROWS);
  const parsed = pages.map(parseRow).filter((r) => r.status === STATUS.queue);
  let cost = 0;

  const rows = parsed.map((r) => ({
    pageId: r.pageId, rawKeyword: r.keyword, keyword: normalizeKeyword(r.keyword),
    was: r.kd != null || r.sv != null || r.country.length ? { kd: r.kd, sv: r.sv, country: r.country } : null,
    currentCountry: r.country,
  }));

  const toSend = [...new Set(rows.filter((r) => r.keyword && sendable(r.keyword)).map((r) => r.keyword))];
  const data = { us: new Map(), au: new Map(), click: new Map() };
  let failed = null;

  if (toSend.length) {
    const calls = [['us', () => dfs.overview(toSend, 'United States')], ['au', () => dfs.overview(toSend, 'Australia')], ['click', () => dfs.clickstream(toSend)]];
    for (const [key, fn] of calls) {
      let r = await fn();
      cost += r.cost;
      if (!r.ok) { r = await fn(); cost += r.cost; } // one retry (charges again)
      if (!r.ok) { failed = `DataForSEO call failed (${r.reason}).`; break; }
      data[key] = r.byKeyword;
    }
  }

  // Extra lookups for keywords with no US/AU data: the top other country, at most 2 calls.
  const fallback = new Map(); // keyword -> {from, kd, sv}
  if (!failed) {
    const need = toSend.filter((k) => !hasData(data.us.get(k)) && !hasData(data.au.get(k)));
    const byIso = new Map();
    for (const k of need) {
      const top = (data.click.get(k) ?? []).filter((c) => c.iso !== 'US' && c.iso !== 'AU' && c.sv > 0 && ISO_TO_NAME[c.iso]).sort((a, b) => b.sv - a.sv)[0];
      if (top) byIso.set(top.iso, [...(byIso.get(top.iso) ?? []), k]);
    }
    for (const [iso, kws] of [...byIso].slice(0, MAX_EXTRA_COUNTRY_CALLS)) {
      let r = await dfs.overview(kws, ISO_TO_NAME[iso]);
      cost += r.cost;
      if (!r.ok) continue;
      for (const k of kws) { const d = r.byKeyword.get(k); if (hasData(d)) fallback.set(k, { from: iso, ...d }); }
    }
  }

  const date = day(now);
  const out = rows.map((r) => {
    const base = { pageId: r.pageId, keyword: r.rawKeyword, was: r.was };
    if (!r.keyword) return { ...base, action: 'skip', reason: 'Empty Focus Keyword' };
    if (!sendable(r.keyword)) return { ...base, action: 'reject', status: STATUS.rejected, noteLine: `Not checked: keyword too long or too short (checked ${date}).`, reason: 'Too long or too short to check' };
    if (failed) return { ...base, action: 'unchecked', reason: failed };
    const best = pickKdSv(data.us.get(r.keyword), data.au.get(r.keyword)) ?? fallback.get(r.keyword) ?? null;
    if (!best) {
      const seen = data.us.has(r.keyword) || data.au.has(r.keyword) || data.click.has(r.keyword);
      return { ...base, action: 'reject', status: STATUS.rejected, noteLine: `No data in DataForSEO (checked ${date}).${seen ? '' : ' Check the spelling.'}`, reason: 'No data' };
    }
    let countries = chooseCountries(data.click.get(r.keyword), countryOptions);
    const countryKept = !countries.length && r.currentCountry.length > 0;
    if (countryKept) countries = r.currentCountry;
    const ts = tierAndScore(best.kd, best.sv, countries);
    const differs = r.was && (r.was.kd !== best.kd || r.was.sv !== best.sv || r.was.country.join() !== countries.join());
    return {
      ...base, action: 'fill', status: STATUS.review, kd: Math.round(best.kd), sv: Math.round(best.sv), country: countries, countryKept,
      from: best.from, tier: ts.tier, eligible: ts.eligible, score: ts.score,
      noteLine: differs ? `Previous values: KD ${r.was.kd ?? '-'}, SV ${r.was.sv ?? '-'}, Country ${r.was.country.join(' + ') || '-'} (replaced ${date}).` : null,
    };
  });

  out.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  const count = (f) => out.filter(f).length;
  return {
    version: 1, createdAt: now.toISOString(), databaseId, rows: out, cost: Math.round(cost * 10000) / 10000, moreWaiting: hasMore,
    counts: { total: out.length, inReview: count((r) => r.action === 'fill'), rejected: count((r) => r.action === 'reject'), unchecked: count((r) => r.action === 'unchecked'), skipped: count((r) => r.action === 'skip') },
  };
}

export function renderMarkdown(plan, title = 'Keyword plan') {
  const rows = plan.rows.map((r, i) => {
    const was = r.was ? `KD ${r.was.kd ?? '-'}, SV ${r.was.sv ?? '-'}, ${r.was.country.join(' + ') || '-'}` : '';
    const status = r.action === 'unchecked' ? 'not checked (stays in AI Processing)' : r.action === 'skip' ? 'skipped' : r.status;
    const tier = r.action !== 'fill' ? '' : r.eligible ? `Tier ${r.tier}` : 'Not eligible';
    return `| ${i + 1} | ${r.keyword} | ${r.kd ?? ''} | ${r.sv ?? ''} | ${(r.country ?? []).join(' + ')}${r.countryKept ? ' (kept)' : ''} | ${r.from ?? ''} | ${tier} | ${status} | ${was} |`;
  });
  const c = plan.counts;
  return [
    `# ${title}`, '',
    `${c.total} keywords: ${c.inReview} ready for In Review, ${c.rejected} to Rejected, ${c.unchecked} not checked (stay in AI Processing), ${c.skipped} skipped. Nothing has been written to Notion yet.`,
    plan.moreWaiting ? `More keywords are still waiting in AI Processing (max ${MAX_ROWS} per run).` : '',
    `DataForSEO cost: $${plan.cost}.`, '',
    '| # | Focus Keyword | KD | SV | Country (Ahref) | From | Tier | New status | Was |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- |', ...rows, '',
    'KD = how hard to rank (lower is easier). SV = searches per month. Tier = fit with our target countries (Tier 1 is best). Not eligible = too hard or too few searches.', '',
  ].filter((l, i, a) => !(l === '' && a[i - 1] === '' )).join('\n');
}
