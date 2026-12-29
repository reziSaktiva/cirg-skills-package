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
      { key: 'AHREFS_MCP_KEY', label: 'Ahrefs MCP key', secret: true, help: 'app.ahrefs.com, Account settings, API keys, create an MCP key. The plan must be Lite or higher. Get it from your team lead.' },
    ],
    // No ping: Ahrefs does not permit scripts to call its MCP endpoint, so only the agent may use the key (the cirg-setup skill has it
    // call the Ahrefs subscription-info tool to confirm the key works).
    async verify() {
      return { ok: true, warning: 'The Ahrefs MCP key is not checked by the CLI; your agent confirms it through the Ahrefs MCP.' };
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
  elevenlabs: {
    label: 'ElevenLabs (story voice-over)',
    fields: [
      { key: 'ELEVENLABS_API_KEY', label: 'ElevenLabs API key', secret: true, help: 'elevenlabs.io/app/developers/api-keys, Create API key, and allow Text to Speech and Voices read. Commercial use needs a paid plan (Starter or higher). Get it from your team lead.' },
      { key: 'ELEVENLABS_VOICE_ID', label: 'Brand voice ID', secret: false, help: 'elevenlabs.io Voices page, open the brand voice, "..." menu, Copy voice ID.' },
    ],
    // Reads the voice record: free, and it proves the key works and the voice exists. Making speech would cost credit.
    async verify(env) {
      const r = await ping(`https://api.elevenlabs.io/v1/voices/${encodeURIComponent(env.ELEVENLABS_VOICE_ID)}`, { 'xi-api-key': env.ELEVENLABS_API_KEY });
      if (r.ok) return r;
      if (r.status === 401 || r.status === 403) return { ok: false, reason: 'ElevenLabs rejected the API key. Check it was copied whole, and that it allows Text to Speech and Voices read.' };
      if (r.status === 400 || r.status === 404 || r.status === 422) return { ok: false, reason: 'ElevenLabs cannot find that voice. Copy the voice ID again from the Voices page.' };
      return { ok: false, reason: r.reason ?? `ElevenLabs answered ${r.status}.` };
    },
  },
};

// Which services each skill needs.
export const SKILL_SERVICES = {
  'cirg-keyword-research': ['notion', 'ahrefs'],
  'cirg-create-recipe-draft': [],
  'cirg-create-roundup-draft': [],
  'cirg-image-edit': [],
  'cirg-create-short-videos': ['elevenlabs'],
  'cirg-create-full-videos': [], // no key: the full video has captions and music, no voice-over (ADR 0029, 0031)
  'cirg-schedule-posts': [], // Buffer's MCP sign-in, no key (ADR 0030): readiness is the MCP entry, see check.mjs
};

// Services a skill can use but does not need to start. A missing one never blocks the skill; it only limits one step.
// Recipe draft: WordPress is only needed to send the draft to the site, Notion only to look up keywords.
export const SKILL_OPTIONAL_SERVICES = {
  'cirg-image-edit': ['wp'], // images are made without it; only the preview of the article reads the site
  'cirg-create-recipe-draft': ['notion', 'wp'],
  'cirg-create-roundup-draft': ['notion', 'wp'], // recipes are read from the public API; WordPress is only for the draft
};

// Optional services a job connects only when the editor first wants that step, so the keys form does not ask for them up front.
export const SERVICES_OFFERED_LATER = {
  'cirg-image-edit': ['wp'], // offered when the editor says yes to setting the images in the article
};

// What to tell an editor when a credential is missing or rejected. The agent opens a local form (cirg-setup skill).
export const connectHint = (name) => `Say "connect ${name}" and your agent will open a form to connect it (cirg-setup skill).`;
