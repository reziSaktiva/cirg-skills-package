// Minimal Notion REST client for the keywords table. Pinned to a stable API version.
const VERSION = '2022-06-28';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const COLUMNS = {
  keyword: ['Focus Keyword', 'title'],
  status: ['Keyword Status', 'select'],
  kd: ['KD', 'number'],
  sv: ['SV', 'number'],
  country: ['Country (Ahref)', 'multi_select'],
  note: ['Note', 'rich_text'],
};
export const STATUS = { queue: 'AI Processing', review: 'In Review', rejected: 'Rejected' };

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
    if (res.status === 401) throw new Error('Notion rejected the token. Run: npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git auth notion');
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Notion ${res.status}: ${json.message ?? 'request failed'}`);
    if (pauseMs) await sleep(pauseMs);
    return json;
  }

  return {
    getDatabase: (id) => call('GET', `/databases/${normalizeId(id)}`),
    getPage: (id) => call('GET', `/pages/${id}`),
    updatePage: (id, properties) => call('PATCH', `/pages/${id}`, { properties }),
    async queryQueue(id, limit) {
      const out = await call('POST', `/databases/${normalizeId(id)}/query`, {
        filter: { property: COLUMNS.status[0], select: { equals: STATUS.queue } },
        page_size: limit,
      });
      return { pages: out.results, hasMore: !!out.has_more };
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
  const opts = optionNames(db, COLUMNS.status[0]);
  for (const s of Object.values(STATUS)) if (props[COLUMNS.status[0]] && !opts.includes(s)) problems.push(`Keyword Status has no "${s}" choice yet.`);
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
    status: p[COLUMNS.status[0]]?.select?.name ?? null,
    kd: p[COLUMNS.kd[0]]?.number ?? null,
    sv: p[COLUMNS.sv[0]]?.number ?? null,
    country: (p[COLUMNS.country[0]]?.multi_select ?? []).map((o) => o.name),
    noteRich: p[COLUMNS.note[0]]?.rich_text ?? [],
    note: plain(p[COLUMNS.note[0]]?.rich_text),
  };
}
