// What each service needs, where to find it, and how to test it.
// verify() makes one cheap read-only call. It must never log a secret.

const basic = (u, p) => 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64');

async function ping(url, headers) {
  let res;
  try {
    res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
  } catch (e) {
    return { ok: false, reason: `Could not reach the service (${e.cause?.code ?? e.message}).` };
  }
  return { ok: res.ok, status: res.status };
}

export const SERVICES = {
  notion: {
    label: 'Notion',
    shared: true,
    fields: [
      { key: 'NOTION_TOKEN', label: 'Notion integration secret', secret: true, help: 'notion.so/my-integrations, then your integration, then "Internal Integration Secret". Get it from your team lead.' },
      { key: 'NOTION_KEYWORDS_DB', label: 'Keywords database ID', secret: false, help: 'The 32-character part of the keywords table URL, before "?v=". The integration must be shared with that table.' },
    ],
    async verify(env) {
      const id = env.NOTION_KEYWORDS_DB.replace(/-/g, '').match(/[0-9a-f]{32}/i)?.[0];
      if (!id) return { ok: false, reason: 'NOTION_KEYWORDS_DB is not a valid database ID.' };
      const r = await ping(`https://api.notion.com/v1/databases/${id}`, { Authorization: `Bearer ${env.NOTION_TOKEN}`, 'Notion-Version': '2022-06-28' });
      if (r.ok) return r;
      if (r.status === 401) return { ok: false, reason: 'Notion rejected the token.' };
      if (r.status === 404) return { ok: false, reason: 'Notion cannot see that table. Share it with the integration (… menu, Connections).' };
      return { ok: false, reason: r.reason ?? `Notion answered ${r.status}.` };
    },
  },
  dataforseo: {
    label: 'DataForSEO',
    shared: true,
    fields: [
      { key: 'DATAFORSEO_LOGIN', label: 'DataForSEO API login', secret: false, help: 'app.dataforseo.com, then API Access. Get it from your team lead.' },
      { key: 'DATAFORSEO_PASSWORD', label: 'DataForSEO API password', secret: true, help: 'The API password, not your website password.' },
    ],
    async verify(env) {
      const r = await ping('https://api.dataforseo.com/v3/appendix/user_data', { Authorization: basic(env.DATAFORSEO_LOGIN, env.DATAFORSEO_PASSWORD) });
      if (r.ok) return r;
      if (r.status === 401) return { ok: false, reason: 'DataForSEO rejected the login or password.' };
      return { ok: false, reason: r.reason ?? `DataForSEO answered ${r.status}.` };
    },
  },
  wp: {
    label: 'WordPress',
    shared: false,
    fields: [
      { key: 'WP_URL', label: 'WordPress site URL', secret: false, help: 'The site address, no trailing slash.' },
      { key: 'WP_USER', label: 'Your WordPress username', secret: false, help: 'Your own account, never a shared one: it becomes the post author.' },
      { key: 'WP_APP_PASSWORD', label: 'Your WordPress application password', secret: true, help: 'wp-admin, Users, your profile, Application Passwords, name it "cirg", Add. Shown once.' },
    ],
    async verify(env) {
      const base = env.WP_URL.replace(/\/+$/, '');
      const r = await ping(`${base}/wp-json/wp/v2/users/me`, { Authorization: basic(env.WP_USER, env.WP_APP_PASSWORD.replace(/\s+/g, ' ')) });
      if (r.ok) return r;
      if (r.status === 401 || r.status === 403) return { ok: false, reason: 'WordPress rejected the username or application password.' };
      return { ok: false, reason: r.reason ?? `WordPress answered ${r.status}.` };
    },
  },
};

// Which services each skill needs.
export const SKILL_SERVICES = {
  'cirg-keyword-research': ['notion', 'dataforseo'],
  'cirg-recipe-draft': ['wp'],
  'cirg-image-edit': [],
  'cirg-video-edit': [],
};
