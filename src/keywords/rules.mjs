// Pure rules ported from the cirg-keyword-research skill. No I/O here.

export const MAX_ROWS = 25;
export const MAX_EXTRA_COUNTRY_CALLS = 2;

export const normalizeKeyword = (raw) => String(raw ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

// Too long or too short keywords are never sent to DataForSEO.
export function sendable(k) {
  return k.length >= 3 && k.length <= 80 && k.split(' ').length <= 10;
}

// DataForSEO country_iso_code -> Notion option name (existing options only).
export const COUNTRY_OPTION = { US: 'USA', AU: 'Australia', GB: 'UK' };
// Location names for extra lookups, and for matching other options like "Canada".
export const ISO_TO_NAME = {
  US: 'United States', AU: 'Australia', GB: 'United Kingdom', CA: 'Canada', NZ: 'New Zealand',
  IE: 'Ireland', IN: 'India', ZA: 'South Africa', SG: 'Singapore', PH: 'Philippines', DE: 'Germany', FR: 'France',
};

export const hasData = (d) => !!d && d.sv != null && d.kd != null;

// Higher SV / (KD + 1) wins; a tie goes to the US.
export function pickKdSv(us, au) {
  const cands = [];
  if (hasData(us)) cands.push({ from: 'US', ...us });
  if (hasData(au)) cands.push({ from: 'AU', ...au });
  if (!cands.length) return null;
  const opp = (c) => c.sv / (c.kd + 1);
  return cands.reduce((best, c) => (opp(c) > opp(best) ? c : best));
}

// distribution: [{iso, sv}]; options: existing Notion option names. Top 2, never invents an option.
export function chooseCountries(distribution, options) {
  const lower = new Map(options.map((o) => [o.toLowerCase(), o]));
  const out = [];
  for (const { iso, sv } of [...(distribution ?? [])].sort((a, b) => b.sv - a.sv)) {
    if (!(sv > 0)) continue;
    const opt = (COUNTRY_OPTION[iso] && options.includes(COUNTRY_OPTION[iso]) && COUNTRY_OPTION[iso]) || lower.get((ISO_TO_NAME[iso] ?? '').toLowerCase());
    if (opt && !out.includes(opt)) out.push(opt);
    if (out.length === 2) break;
  }
  return out;
}

export function tierAndScore(kd, sv, countries) {
  const eligible = kd < 30 && sv > 1000;
  if (!eligible) return { tier: null, eligible: false, score: Math.round(sv / (kd + 1)) }; // weight 0
  const n = ['USA', 'Australia'].filter((c) => countries.includes(c)).length;
  const tier = n === 2 ? 1 : n === 1 ? 2 : 3;
  const weight = { 1: 3, 2: 2, 3: 1 }[tier];
  return { tier, eligible: true, score: weight * 1_000_000 + Math.round(sv / (kd + 1)) };
}
