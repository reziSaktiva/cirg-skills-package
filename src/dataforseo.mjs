// Minimal DataForSEO client. Every call costs money: callers must not repeat successful calls.
export class DfsAuthError extends Error {}
export class DfsBalanceError extends Error {}

export function createDfs({ login, password, fetchImpl = fetch }) {
  const auth = 'Basic ' + Buffer.from(`${login}:${password}`).toString('base64');

  async function post(path, data) {
    let res;
    try {
      res = await fetchImpl(`https://api.dataforseo.com${path}`, {
        method: 'POST',
        headers: { Authorization: auth, 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
    } catch (e) {
      return { ok: false, cost: 0, items: [], reason: `network: ${e.message}` };
    }
    if (res.status === 401) throw new DfsAuthError('DataForSEO rejected the login. Run: npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git auth dataforseo');
    const json = await res.json().catch(() => ({}));
    const task = json.tasks?.[0];
    const code = task?.status_code ?? json.status_code;
    if (code === 40100) throw new DfsAuthError('DataForSEO rejected the login. Run: npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git auth dataforseo');
    if (code === 40200) throw new DfsBalanceError('DataForSEO has no credit left. Ask the site admin to top up the account.');
    const cost = Number(json.cost ?? task?.cost ?? 0) || 0;
    if (code !== 20000) return { ok: false, cost, items: [], reason: `status ${code}` };
    return { ok: true, cost, items: task.result?.[0]?.items ?? [] };
  }

  const toMap = (items, pick) => new Map(items.filter((i) => i?.keyword).map((i) => [String(i.keyword).toLowerCase(), pick(i)]));

  return {
    async overview(keywords, location) {
      const r = await post('/v3/dataforseo_labs/google/keyword_overview/live', [{ keywords, location_name: location, language_code: 'en' }]);
      return { ...r, byKeyword: toMap(r.items, (i) => ({ sv: i.keyword_info?.search_volume ?? null, kd: i.keyword_properties?.keyword_difficulty ?? null })) };
    },
    async clickstream(keywords) {
      const r = await post('/v3/keywords_data/clickstream_data/global_search_volume/live', [{ keywords }]);
      return { ...r, byKeyword: toMap(r.items, (i) => (i.country_distribution ?? []).map((c) => ({ iso: c.country_iso_code, sv: c.search_volume ?? 0 }))) };
    },
  };
}
