// What each service needs, where to find it, and how to test it.
// verify() makes one cheap read-only call. It must never log a secret.

// The WordPress backend is fixed: editors cannot change it, so nobody points the tool at the wrong site.
export const WP_URL = 'https://wp.cookitrealgood.com';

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
    fields: [
      { key: 'NOTION_TOKEN', label: 'Notion integration secret', secret: true, help: 'Create an internal integration at notion.so/profile/integrations (or use the one your team lead gave you), then copy its "Internal Integration Secret". Step by step: guides/NOTION-SETUP.md.' },
      { key: 'NOTION_KEYWORDS_DB', label: 'Keywords database ID', secret: false, help: 'Open the keywords table as a full page and copy the 32-character part of its URL, before "?v=". Then add the integration to that table (… menu, Connections), or the check fails. See guides/NOTION-SETUP.md.' },
    ],
    async verify(env) {
      const id = env.NOTION_KEYWORDS_DB.replace(/-/g, '').match(/[0-9a-f]{32}/i)?.[0];
      if (!id) return { ok: false, reason: 'NOTION_KEYWORDS_DB is not a valid database ID.' };
      const r = await ping(`https://api.notion.com/v1/databases/${id}`, { Authorization: `Bearer ${env.NOTION_TOKEN}`, 'Notion-Version': '2022-06-28' });
      if (r.ok) return r;
      if (r.status === 401) return { ok: false, reason: 'Notion rejected the token. Copy the Internal Integration Secret of your integration again (guides/NOTION-SETUP.md, step 2).' };
      if (r.status === 404) return { ok: false, reason: 'Notion cannot see that table. Open the keywords table, click … (top right), Connections, and add your integration. If it is already added, check the database ID belongs to the table, not to a page (guides/NOTION-SETUP.md).' };
      return { ok: false, reason: r.reason ?? `Notion answered ${r.status}.` };
    },
  },
  ahrefs: {
    label: 'Ahrefs',
    fields: [
      { key: 'AHREFS_API_KEY', label: 'Ahrefs API key', secret: true, help: 'app.ahrefs.com, Account settings, API keys, create an API v3 key. The plan must include API access (Lite or higher). Get it from your team lead.' },
    ],
    async verify(env) {
      const r = await ping('https://api.ahrefs.com/v3/subscription-info/limits-and-usage', { Authorization: `Bearer ${env.AHREFS_API_KEY}`, Accept: 'application/json' });
      if (r.ok) return r;
      if (r.status === 401) return { ok: false, reason: 'Ahrefs rejected the API key.' };
      if (r.status === 403) return { ok: false, reason: 'Ahrefs accepted the key but says it cannot use the API. Check that the plan includes API access.' };
      // This ping path is not confirmed against a live key: a missing page or an Ahrefs outage must not block a valid key.
      if (r.status === 404 || r.status >= 500) return { ok: true, status: r.status, warning: `Ahrefs answered ${r.status} to the key check; the key could not be confirmed.` };
      return { ok: false, reason: r.reason ?? `Ahrefs answered ${r.status}.` };
    },
  },
  wp: {
    label: 'WordPress',
    fields: [
      { key: 'WP_USER', label: 'Your WordPress username', secret: false, help: 'Your own account, never a shared one: it becomes the post author.' },
      { key: 'WP_APP_PASSWORD', label: 'Your WordPress application password', secret: true, help: 'wp-admin, Users, your profile, Application Passwords, name it "cirg", Add. Shown once.' },
    ],
    async verify(env) {
      const r = await ping(`${WP_URL}/wp-json/wp/v2/users/me`, { Authorization: basic(env.WP_USER, env.WP_APP_PASSWORD.replace(/\s+/g, ' ')) });
      if (r.ok) return r;
      if (r.status === 401 || r.status === 403) return { ok: false, reason: 'WordPress rejected the username or application password.' };
      return { ok: false, reason: r.reason ?? `WordPress answered ${r.status}.` };
    },
  },
};

// Which services each skill needs.
export const SKILL_SERVICES = {
  'cirg-keyword-research': ['notion', 'ahrefs'],
  'cirg-create-recipe-draft': [],
  'cirg-image-edit': [],
  'cirg-video-edit': [],
};

// Services a skill can use but does not need to start. A missing one never blocks the skill; it only limits one step.
// Recipe draft: WordPress is only needed to send the draft to the site, Notion only to look up keywords.
export const SKILL_OPTIONAL_SERVICES = {
  'cirg-create-recipe-draft': ['notion', 'wp'],
};

// What to tell an editor when a credential is missing or rejected. The agent opens a local form (cirg-setup skill).
export const connectHint = (name) => `Say "connect ${name}" and your agent will open a form to connect it (cirg-setup skill).`;
