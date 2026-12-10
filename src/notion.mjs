// Minimal Notion REST client for the keywords table. Pinned to a stable API version.
import { splitRelated, joinRelated } from './keywords/rules.mjs';
export { splitRelated, joinRelated };
const VERSION = '2022-06-28';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const COLUMNS = {
  keyword: ['Focus Keyword', 'title'],
  kd: ['KD', 'number'],
  sv: ['SV', 'number'],
  country: ['Country (Ahref)', 'multi_select'],
  note: ['Note', 'rich_text'],
};

// Optional column: the related keywords of a focus keyword, one text cell, comma-separated. The table works without it;
// it is only needed once related keywords are saved (see relatedColumnProblem).
export const RELATED_COLUMN = ['Related Keywords', 'rich_text'];

export function relatedColumnProblem(db) {
  const p = db.properties?.[RELATED_COLUMN[0]];
  if (!p) return `The table is missing the column "${RELATED_COLUMN[0]}" (type text).`;
  if (p.type !== RELATED_COLUMN[1]) return `The column "${RELATED_COLUMN[0]}" must be type text (it is ${p.type}).`;
  return null;
}

export function normalizeId(id) {
  const m = String(id).replace(/-/g, '').match(/[0-9a-f]{32}/i);
  if (!m) throw new Error('NOTION_KEYWORDS_DB is not a valid Notion database ID.');
  return m[0];
}

export function createNotion({ token, fetchImpl = fetch, pauseMs = 350 }) {
  async function call(method, path, body, attempt = 0) {
    const res = await fetchImpl(`https://api.notion.com/v1${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Notion-Version': VERSION, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 429 && attempt < 2) {
      await sleep((Number(res.headers?.get?.('retry-after')) || 2) * 1000);
      return call(method, path, body, attempt + 1);
    }
    if (res.status === 401) throw new Error('Notion rejected the token. Say "connect notion" and your agent will open a form to connect it (cirg-setup skill).');
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Notion ${res.status}: ${json.message ?? 'request failed'}`);
    if (pauseMs) await sleep(pauseMs);
    return json;
  }

  return {
    getDatabase: (id) => call('GET', `/databases/${normalizeId(id)}`),
    getPage: (id) => call('GET', `/pages/${id}`),
    updatePage: (id, properties) => call('PATCH', `/pages/${id}`, { properties }),
    createPage: (databaseId, properties) => call('POST', '/pages', { parent: { database_id: normalizeId(databaseId) }, properties }),
    // Rows whose Focus Keyword matches (case and extra spaces ignored): `contains` narrows, the exact match is checked here.
    async findByKeyword(databaseId, keyword) {
      const out = await call('POST', `/databases/${normalizeId(databaseId)}/query`, {
        filter: { property: COLUMNS.keyword[0], title: { contains: keyword } },
        page_size: 25,
      });
      const norm = (t) => String(t).trim().replace(/\s+/g, ' ').toLowerCase();
      return out.results.map(parseRow).filter((r) => norm(r.keyword) === norm(keyword));
    },
  };
}

// Returns a list of plain-language problems; empty means the table is usable.
export function checkSchema(db) {
  const problems = [];
  const props = db.properties ?? {};
  for (const [name, type] of Object.values(COLUMNS)) {
    if (!props[name]) problems.push(`The table is missing the column "${name}".`);
    else if (props[name].type !== type) problems.push(`The column "${name}" must be type ${type} (it is ${props[name].type}).`);
  }
  return problems;
}

export function optionNames(db, column) {
  const p = db.properties?.[column];
  return (p?.[p?.type]?.options ?? []).map((o) => o.name);
}

const plain = (rich) => (rich ?? []).map((t) => t.plain_text ?? '').join('');

export function parseRow(page) {
  const p = page.properties ?? {};
  return {
    pageId: page.id,
    keyword: plain(p[COLUMNS.keyword[0]]?.title).trim(),
    kd: p[COLUMNS.kd[0]]?.number ?? null,
    sv: p[COLUMNS.sv[0]]?.number ?? null,
    country: (p[COLUMNS.country[0]]?.multi_select ?? []).map((o) => o.name),
    noteRich: p[COLUMNS.note[0]]?.rich_text ?? [],
    note: plain(p[COLUMNS.note[0]]?.rich_text),
    related: splitRelated(plain(p[RELATED_COLUMN[0]]?.rich_text)),
  };
}
