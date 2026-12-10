// Reads the Ahrefs results the agent fetched through the Ahrefs MCP tools (keywords-explorer) and saved to a file.
// No call to Ahrefs is made here: Ahrefs does not permit scripts to call its MCP endpoint, so only the agent may.
// File shape: { "overview": { "US": <tool result>, "CA": ... }, "related": { "<seed keyword>": <tool result> } }
import { normalizeKeyword } from './keywords/rules.mjs';

// A tool result is the JSON the tool returned: { keywords: [{ keyword, volume, difficulty, volume_monthly_history }] } (a bare array also works).
const rows = (r) => (Array.isArray(r) ? r : r?.keywords ?? null);

export function fromAhrefsData(data) {
  return {
    // Same interface the run builder always used: returns Map(keyword -> {sv, kd, history}) or {ok:false, reason}.
    async overview(_keywords, country) {
      const list = rows(data?.overview?.[country]);
      if (!list) return { ok: false, reason: `no data for ${country} in the Ahrefs data file` };
      const byKeyword = new Map();
      for (const k of list) {
        if (!k?.keyword) continue;
        byKeyword.set(String(k.keyword).toLowerCase(), {
          sv: k.volume ?? null,
          kd: k.difficulty ?? null,
          history: (k.volume_monthly_history ?? []).map((h) => ({ date: h.date, volume: h.volume ?? 0 })),
        });
      }
      return { ok: true, byKeyword };
    },
    async relatedTerms(seed) {
      const key = Object.keys(data?.related ?? {}).find((s) => normalizeKeyword(s) === normalizeKeyword(seed));
      const list = key == null ? null : rows(data.related[key]);
      if (!list) return { ok: false, reason: `no related terms for "${seed}" in the Ahrefs data file` };
      return { ok: true, ideas: list.filter((k) => k?.keyword).map((k) => ({ keyword: String(k.keyword).toLowerCase(), sv: k.volume ?? null, kd: k.difficulty ?? null })) };
    },
  };
}
