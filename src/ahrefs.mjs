// Minimal Ahrefs API v3 client (Keywords Explorer overview). Every call spends API units:
// callers must not repeat successful calls. Not tried against a live key yet.
export class AhrefsAuthError extends Error {}
export class AhrefsPlanError extends Error {}

const BASE = 'https://api.ahrefs.com/v3';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createAhrefs({ key, fetchImpl = fetch, pauseMs = 1100 }) {
  async function get(path, params, attempt = 0) {
    const url = `${BASE}${path}?${new URLSearchParams(params)}`;
    let res;
    try {
      res = await fetchImpl(url, { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' } });
    } catch (e) {
      return { ok: false, reason: `network: ${e.message}` };
    }
    if (res.status === 429 && attempt < 2) {
      await sleep((Number(res.headers?.get?.('retry-after')) || 5) * 1000);
      return get(path, params, attempt + 1);
    }
    if (res.status === 401) throw new AhrefsAuthError('Ahrefs rejected the API key. Say "connect ahrefs" and your agent will open a form to connect it (cirg-setup skill).');
    if (res.status === 403) throw new AhrefsPlanError('Ahrefs says this key cannot use the API. Check that the plan includes API access and that the key is an API v3 key.');
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, reason: `status ${res.status}${json.error ? `: ${json.error}` : ''}` };
    if (pauseMs) await sleep(pauseMs); // stay well under 60 requests a minute
    return { ok: true, json };
  }

  return {
    // keywords: already normalized, no commas. Returns Map(keyword -> {sv, kd, history:[{date, volume}]}).
    async overview(keywords, country, { from, to }) {
      const r = await get('/keywords-explorer/overview', {
        select: 'keyword,volume,difficulty,volume_monthly_history',
        country,
        keywords: keywords.join(','),
        volume_monthly_date_from: from,
        volume_monthly_date_to: to,
      });
      if (!r.ok) return r;
      const byKeyword = new Map();
      for (const k of r.json.keywords ?? []) {
        if (!k?.keyword) continue;
        byKeyword.set(String(k.keyword).toLowerCase(), {
          sv: k.volume ?? null,
          kd: k.difficulty ?? null,
          history: (k.volume_monthly_history ?? []).map((h) => ({ date: h.date, volume: h.volume ?? 0 })),
        });
      }
      return { ok: true, byKeyword };
    },

    // Ideas that top-ranking pages for the keyword also rank for. Returns [{keyword, sv, kd}], best SV first.
    // One call per keyword; the row limit caps what Ahrefs charges. Not tried against a live key yet.
    async relatedTerms(keyword, country, { limit }) {
      const r = await get('/keywords-explorer/related-terms', {
        select: 'keyword,volume,difficulty',
        country,
        keywords: keyword,
        order_by: 'volume:desc',
        limit: String(limit),
      });
      if (!r.ok) return r;
      const ideas = (r.json.keywords ?? [])
        .filter((k) => k?.keyword)
        .map((k) => ({ keyword: String(k.keyword).toLowerCase(), sv: k.volume ?? null, kd: k.difficulty ?? null }));
      return { ok: true, ideas };
    },
  };
}
