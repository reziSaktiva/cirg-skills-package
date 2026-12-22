// WordPress MCP Adapter client over HTTP (JSON-RPC). The plugin ability is not on the
// plain REST API, so we speak the same protocol the Claude Desktop connector used.
const PROTOCOL = '2025-03-26';

export class WpError extends Error {}

export const basicAuth = (user, password) => 'Basic ' + Buffer.from(`${user}:${password}`).toString('base64');
export const unreachable = (e) => `Could not reach the website (${e.cause?.code ?? e.message}).`;
export const REJECTED = 'WordPress rejected the username or application password. Say "connect wp" and your agent will open a form to connect it (cirg-setup skill).';

export function createWp({ url, user, password, fetchImpl = fetch }) {
  const endpoint = `${url.replace(/\/+$/, '')}/wp-json/mcp/mcp-adapter-default-server`;
  const auth = basicAuth(user, password);
  let sessionId = null;
  let nextId = 1;
  let tools = null;

  async function rpc(method, params, { notification = false } = {}) {
    const headers = { Authorization: auth, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
    if (sessionId) headers['Mcp-Session-Id'] = sessionId;
    const body = { jsonrpc: '2.0', method, params };
    if (!notification) body.id = nextId++;
    let res;
    try {
      res = await fetchImpl(endpoint, { method: 'POST', headers, body: JSON.stringify(body) });
    } catch (e) {
      throw new WpError(unreachable(e));
    }
    if (res.status === 401 || res.status === 403) throw new WpError(REJECTED);
    if (res.status === 404) throw new WpError('The site has no MCP endpoint. Ask the site admin to install and activate the CIRG draft plugin and the MCP Adapter.');
    const sid = res.headers.get('mcp-session-id');
    if (sid) sessionId = sid;
    if (notification) return null;
    const raw = await res.text();
    let json;
    try {
      json = (res.headers.get('content-type') ?? '').includes('event-stream')
        ? JSON.parse(raw.split('\n').filter((l) => l.startsWith('data:')).pop().slice(5))
        : JSON.parse(raw);
    } catch {
      throw new WpError(`The website answered with something that is not MCP (HTTP ${res.status}).`);
    }
    if (json.error) throw new WpError(`WordPress: ${json.error.message ?? JSON.stringify(json.error)}`);
    return json.result;
  }

  async function init() {
    if (tools) return;
    await rpc('initialize', { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'cirg', version: '0.1.0' } });
    await rpc('notifications/initialized', {}, { notification: true });
    tools = (await rpc('tools/list', {})).tools ?? [];
  }

  // Direct tool if the server exposes the ability as one, else the adapter's execute-ability tool.
  async function callAbility(ability, args) {
    await init();
    const flat = ability.replace(/\//g, '-');
    const direct = tools.find((t) => t.name === flat || t.name === ability);
    let result;
    if (direct) result = await rpc('tools/call', { name: direct.name, arguments: args });
    else if (tools.some((t) => t.name === 'mcp-adapter-execute-ability')) {
      result = await rpc('tools/call', { name: 'mcp-adapter-execute-ability', arguments: { ability_name: ability, parameters: args } });
    } else {
      throw new WpError(`The site does not offer the ability ${ability}. Ask the site admin to install the plugin.`);
    }
    return unwrap(result, ability);
  }

  return {
    callAbility,
    async toolNames() { await init(); return tools.map((t) => t.name); },
    async inputSchema(ability) {
      await init();
      const direct = tools.find((t) => t.name === ability.replace(/\//g, '-'))?.inputSchema;
      if (direct) return direct;
      if (!tools.some((t) => t.name === 'mcp-adapter-get-ability-info')) return null;
      const info = await callAbility('mcp-adapter/get-ability-info', { ability_name: ability });
      return info?.input_schema ?? null;
    },
  };
}

export function unwrap(result, ability = 'ability') {
  const text = (result?.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  let data = result?.structuredContent ?? null;
  if (!data && text) { try { data = JSON.parse(text); } catch { /* plain text */ } }
  if (result?.isError || data?.success === false || data?.error) {
    throw new WpError(`${ability} failed: ${data?.message ?? data?.error?.message ?? data?.error ?? text ?? 'unknown error'}`);
  }
  return data?.data ?? data ?? text;
}
