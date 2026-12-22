// Pure keyword rules. No I/O here.

export const MAX_ROWS = 25; // keywords per run
export const MIN_SV = 1000; // passes when SV is above this ...
export const MAX_KD = 30; // ... and KD is below this, in the same country
export const UNITS_PER_KEYWORD = 56; // estimate: SV + KD + 12 months of history
export const MIN_UNITS_PER_CALL = 50;

// Related keywords (optional step): ideas for a keyword, USA only, best SV first. Ahrefs charges per row returned.
export const RELATED_LIMIT = 20; // ideas per keyword
export const MAX_RELATED_SEEDS = 5; // keywords to find ideas for in one go
export const UNITS_PER_RELATED_ROW = 21; // estimate: keyword (1) + SV (10) + KD (10)

// Priority order: the USA first. iso = Ahrefs country code, name = the Notion option name.
export const COUNTRIES = [
  { iso: 'US', name: 'USA' },
  { iso: 'CA', name: 'Canada' },
  { iso: 'AU', name: 'Australia' },
  { iso: 'GB', name: 'UK' },
  { iso: 'NZ', name: 'New Zealand' },
];

export const normalizeKeyword = (raw) => String(raw ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

// Too long, too short or containing a comma (the API takes a comma-separated list) are never sent.
export function sendable(k) {
  return k.length >= 3 && k.length <= 80 && k.split(' ').length <= 10 && !k.includes(',');
}

export const hasData = (d) => !!d && d.sv != null && d.kd != null;
export const passes = (d) => hasData(d) && d.sv > MIN_SV && d.kd < MAX_KD;

// perCountry: { US: {sv, kd, history}, ... } (missing countries allowed).
// Returns every passing country in priority order and the first one as `best`.
export function evaluate(perCountry) {
  const passing = COUNTRIES.filter((c) => passes(perCountry?.[c.iso])).map((c) => ({ ...c, sv: perCountry[c.iso].sv, kd: perCountry[c.iso].kd }));
  return { passing, best: passing[0] ?? null };
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// The month name with the most searches in the history ("November"), or null when there is no history.
export function trendingMonth(history) {
  const rows = (history ?? []).filter((h) => h?.date && h.volume != null);
  if (!rows.length) return null;
  return MONTHS[Number(rows.reduce((best, h) => (h.volume > best.volume ? h : best)).date.slice(5, 7)) - 1] ?? null;
}

// Best first: passing in the USA, then biggest SV, then lowest KD (using each keyword's best country).
export function rankCompare(a, b) {
  const us = (r) => (r.best?.iso === 'US' ? 0 : 1);
  return us(a) - us(b) || b.best.sv - a.best.sv || a.best.kd - b.best.kd;
}

export function estimateUnits(keywordCount, countryCount = COUNTRIES.length) {
  if (!keywordCount) return 0;
  return countryCount * Math.max(MIN_UNITS_PER_CALL, keywordCount * UNITS_PER_KEYWORD);
}

export function relatedUnits(seedCount) {
  return seedCount * Math.max(MIN_UNITS_PER_CALL, RELATED_LIMIT * UNITS_PER_RELATED_ROW);
}

// The 12 whole months before this one, as YYYY-MM-01 dates, for the history request.
export function historyRange(now = new Date()) {
  const first = (y, m) => new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  return { from: first(y, m - 12), to: first(y, m - 1) };
}

// Related keywords of a focus keyword live in one cell, comma-separated (a keyword never contains a comma).
export const splitRelated = (s) => [...new Set(String(s ?? '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean))];
export const joinRelated = (list) => list.join(', ');

// The editor's picks for one focus keyword: cleaned like any keyword, without the focus keyword itself or repeats.
export const cleanIdeas = (seed, ideas) => [...new Set((ideas ?? []).map(normalizeKeyword).filter((k) => k && sendable(k) && k !== normalizeKeyword(seed)))];

// add: keep what is saved and append the new ones; replace: only the new ones.
// Repeats are found ignoring case, so "Easy Beef Stew" typed by hand in Notion is not added a second time.
export const mergeRelated = (saved, wanted, mode) => {
  if (mode === 'replace') return wanted;
  const have = new Set(saved.map((s) => s.toLowerCase()));
  return [...saved, ...wanted.filter((w) => !have.has(w.toLowerCase()))];
};
