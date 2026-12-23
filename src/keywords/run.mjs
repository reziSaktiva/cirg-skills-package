// Asks Ahrefs about the chosen keywords in every target country, applies the filter and ranks the result.
import { COUNTRIES, MAX_ROWS, normalizeKeyword, sendable, hasData, evaluate, trendingMonth, rankCompare, historyRange, estimateUnits } from './rules.mjs';

// Splits the list into what can be sent now and what waits for the next run.
export function splitBatch(keywords) {
  const unique = [...new Set(keywords.map(normalizeKeyword).filter(Boolean))];
  const checkable = unique.filter(sendable);
  return {
    notCheckable: unique.filter((k) => !sendable(k)),
    batch: checkable.slice(0, MAX_ROWS),
    waiting: checkable.slice(MAX_ROWS),
  };
}

export async function buildRun({ ahrefs, keywords, now = new Date() }) {
  const { notCheckable, batch, waiting } = splitBatch(keywords);
  const range = historyRange(now);
  const data = {}; // iso -> Map(keyword -> {sv, kd, history})

  for (const { iso } of COUNTRIES) {
    if (!batch.length) break;
    const r = await ahrefs.overview(batch, iso, range);
    if (!r.ok) throw new Error(`Ahrefs data is missing for ${iso} (${r.reason}). Nothing was saved; fetch it through the Ahrefs MCP and run it again.`);
    const absent = batch.filter((k) => !r.byKeyword.has(k));
    if (absent.length) throw new Error(`Ahrefs returned no row for ${iso}: ${absent.slice(0, 5).join(', ')}${absent.length > 5 ? ` and ${absent.length - 5} more` : ''}. Nothing was saved; fetch ${iso} again through the Ahrefs MCP and run it again.`);
    data[iso] = r.byKeyword;
  }

  const rows = [
    ...notCheckable.map((keyword) => ({ keyword, result: 'notCheckable', passing: [], best: null, trendingMonth: null, perCountry: {} })),
    ...batch.map((keyword) => {
      const perCountry = Object.fromEntries(COUNTRIES.map(({ iso }) => [iso, data[iso]?.get(keyword) ?? null]));
      const { passing, best } = evaluate(perCountry);
      const anyData = Object.values(perCountry).some(hasData);
      const result = best ? 'passed' : anyData ? 'notPassed' : 'noData';
      return {
        keyword, result, passing, best,
        trendingMonth: trendingMonth(perCountry.US?.history), // the US month, also for keywords that fail the filter
        perCountry: Object.fromEntries(Object.entries(perCountry).map(([iso, d]) => [iso, d ? { sv: d.sv, kd: d.kd } : null])),
      };
    }),
  ];
  const passed = rows.filter((r) => r.result === 'passed').sort(rankCompare);
  const rest = rows.filter((r) => r.result !== 'passed');
  return {
    version: 2, createdAt: now.toISOString(), rows: [...passed, ...rest], waiting,
    estimatedUnits: estimateUnits(batch.length),
    counts: { checked: batch.length, passed: passed.length, notPassed: rows.filter((r) => r.result === 'notPassed').length, noData: rows.filter((r) => r.result === 'noData').length, notCheckable: notCheckable.length, waiting: waiting.length },
  };
}

export function renderRun(run) {
  const c = run.counts;
  const line = (r, i) => {
    const country = r.best ? `${r.best.name}${r.passing.length > 1 ? ` (also ${r.passing.slice(1).map((p) => p.name).join(', ')})` : ''}` : '';
    const outcome = { passed: 'passes', notPassed: 'did not pass filter', noData: 'no data', notCheckable: 'not checkable' }[r.result];
    return `| ${i + 1} | ${r.keyword} | ${r.best?.sv ?? ''} | ${r.best?.kd ?? ''} | ${country} | ${r.trendingMonth ?? ''} | ${outcome} |`;
  };
  return [
    '# Keyword check', '',
    `${c.checked} keywords checked: ${c.passed} pass (SV above 1000 and KD below 30 in the same country); did not pass: ${c.notPassed}; no data: ${c.noData}; cannot be checked: ${c.notCheckable}.${c.waiting ? ` ${c.waiting} more are waiting for the next run (max 25 per run).` : ''}`,
    `Estimated Ahrefs usage: about ${run.estimatedUnits} units.`, '',
    '| # | Focus Keyword | SV | KD | Country | Trending month (USA) | Result |', '| --- | --- | --- | --- | --- | --- | --- |',
    ...run.rows.map(line), '',
    'SV = searches per month (12-month average). KD = how hard it is to rank (lower is easier). Trending month = the month with the most US searches in the last 12 months. Ranked: USA first, then biggest SV, then lowest KD.', '',
  ].join('\n');
}
