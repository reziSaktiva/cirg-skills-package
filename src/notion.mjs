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

// Optional too: the US trending month of a keyword, as a month name. Only an empty cell is ever written.
export const TREND_COLUMN = ['Google Trend', 'rich_text'];

function textColumnProblem(db, [name, type]) {
  const p = db.properties?.[name];
  if (!p) return `The table is missing the column "${name}" (type text).`;
  if (p.type !== type) return `The column "${name}" must be type text (it is ${p.type}).`;
  return null;
}
export const relatedColumnProblem = (db) => textColumnProblem(db, RELATED_COLUMN);
export const trendColumnProblem = (db) => textColumnProblem(db, TREND_COLUMN);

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
    // undefined = the table has no such column, so nothing is known about the cell.
    trend: p[TREND_COLUMN[0]] ? plain(p[TREND_COLUMN[0]].rich_text).trim() : undefined,
  };
}

// Notion through the agent's Notion MCP (the editor signed in; no token here). The CLI cannot call Notion then, so:
// the agent reads the table and the rows into a "found" file, this client answers from that file and records each
// write instead of sending it, and the agent makes those writes with its Notion tools. The rules stay in one place.
//   found = { columns: { "<column>": "title|number|multi_select|text" }, countryOptions: [..],
//             rows: { "<keyword>": null | { page, "<column>": value, ... } } }
const MCP_TYPES = { text: 'rich_text', rich_text: 'rich_text', title: 'title', number: 'number', multi_select: 'multi_select', select: 'select' };
const normKey = (t) => String(t).trim().replace(/\s+/g, ' ').toLowerCase();

// The columns and the keywords the agent has to read, for `foundFormat`.
export function foundFormat({ keywords, columns }) {
  return {
    columns: Object.fromEntries(columns.map(([name, type]) => [name, type === 'rich_text' ? 'text' : type])),
    countryOptions: columns.some(([n]) => n === COLUMNS.country[0]) ? ['<every option of the Country column>'] : undefined,
    rows: Object.fromEntries(keywords.map((k) => [k, { page: '<page URL or ID>', '...': '<the columns above, as they are now>' }])),
  };
}

export function foundNotion(found) {
  if (!found || typeof found !== 'object' || !found.columns || !found.rows) throw new Error('The found file needs "columns" and "rows" (see the format the first run printed).');
  for (const [k, v] of Object.entries(found.rows)) {
    if (v !== null && (typeof v !== 'object' || !v.page)) throw new Error(`The row for "${k}" in the found file needs its "page" (URL or ID), or null when the table has no such row.`);
  }
  const rows = new Map(Object.entries(found.rows).map(([k, v]) => [normKey(k), v]));
  const writes = [];
  const plainOf = (rich) => (rich ?? []).map((t) => t.plain_text ?? t.text?.content ?? '').join('');
  const simple = (props) => Object.fromEntries(Object.entries(props).map(([name, v]) => [name,
    v.title ? plainOf(v.title) : v.rich_text ? plainOf(v.rich_text) : v.multi_select ? v.multi_select.map((o) => o.name) : v.number ?? null]));
  const list = (v) => (Array.isArray(v) ? v.map(String) : v ? String(v).split(/\s*[,+]\s*/).filter(Boolean) : []);
  const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
  return {
    writes,
    async getDatabase() {
      const properties = {};
      for (const [name, type] of Object.entries(found.columns)) {
        const t = MCP_TYPES[type] ?? type;
        properties[name] = { type: t, ...(t === 'multi_select' ? { multi_select: { options: (name === COLUMNS.country[0] ? found.countryOptions ?? [] : []).map((n) => ({ name: n })) } } : {}) };
      }
      return { properties };
    },
    async findByKeyword(_db, keyword) {
      if (!rows.has(normKey(keyword))) throw new Error(`"${keyword}" is not in the found file. Look it up in Notion and add it (null when there is no row)`);
      const r = rows.get(normKey(keyword));
      if (!r) return [];
      const note = String(r[COLUMNS.note[0]] ?? '');
      return [{
        pageId: r.page, keyword: String(r[COLUMNS.keyword[0]] ?? keyword).trim(),
        kd: num(r[COLUMNS.kd[0]]), sv: num(r[COLUMNS.sv[0]]), country: list(r[COLUMNS.country[0]]),
        noteRich: note ? [{ plain_text: note }] : [], note,
        related: splitRelated(String(r[RELATED_COLUMN[0]] ?? '')),
        // undefined = the agent did not read the cell, so it is never written.
        trend: TREND_COLUMN[0] in r ? String(r[TREND_COLUMN[0]] ?? '').trim() : undefined,
      }];
    },
    async updatePage(page, properties) {
      const keyword = Object.entries(found.rows).find(([, r]) => r?.page === page)?.[0];
      writes.push({ keyword, action: 'update', page, set: simple(properties) });
      return {};
    },
    async createPage(_db, properties) {
      const set = simple(properties);
      writes.push({ keyword: set[COLUMNS.keyword[0]], action: 'create', set });
      return {};
    },
  };
}
