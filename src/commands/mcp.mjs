// The agent's MCP connections: Ahrefs (key in .env, never in a config file), and Notion and Buffer (the editor signs in; no key).
//   cirg mcp ahrefs-header   print {"Authorization":"Bearer <key>"} from .env: Claude Code runs it as the MCP server's headersHelper
//   cirg mcp install [agents]  add the "ahrefs" server (and "notion" for Claude Code, Cursor and Codex) to each agent's project MCP file (keeps every other entry)
//   cirg mcp buffer [agents]    add the "buffer" server (Claude Code, Cursor, Codex) for the posts job; no key, the editor signs in once in the agent
//   cirg mcp env [--remove]     make AHREFS_MCP_KEY from .env visible to agents that cannot read .env (src/os-env.mjs); prints only ✓ or ✗
// Only the agent's own MCP client talks to Ahrefs. This command never calls Ahrefs: its terms do not permit scripts to use the MCP endpoint.
import fs from 'node:fs';
import path from 'node:path';
import { loadEnv, parseEnv } from '../env.mjs';
import { setAgentEnv, removeAgentEnv } from '../os-env.mjs';
import { readAgents } from '../chosen.mjs';

export const AHREFS_MCP_URL = 'https://api.ahrefs.com/mcp/mcp?tools=keywords-explorer,subscription-info';

export function ahrefsServer() {
  return {
    type: 'http',
    url: AHREFS_MCP_URL,
    // Static header works when the key is in the shell environment; the helper (which reads .env) wins when it prints one.
    headers: { Authorization: 'Bearer ${AHREFS_MCP_KEY:-}' },
    headersHelper: 'npx --no-install cirg mcp ahrefs-header',
  };
}

// Write one server into a JSON config, keeping every other entry. `mapKey` is where servers live ("mcpServers", "servers", "mcp").
function installJson(file, mapKey, server, extra, name = 'ahrefs') {
  let cfg = {};
  const existed = fs.existsSync(file);
  if (existed) {
    try { cfg = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch { return 'skipped'; }
  }
  if (cfg[mapKey] != null && (typeof cfg[mapKey] !== 'object' || Array.isArray(cfg[mapKey]))) return 'skipped';
  const servers = (cfg[mapKey] ??= {});
  let changed = JSON.stringify(servers[name]) !== JSON.stringify(server);
  servers[name] = server;
  if (extra) changed = extra(cfg) || changed;
  if (!changed) return 'unchanged';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n');
  return existed ? 'updated' : 'created';
}

// Codex reads TOML. No parser here: append one block, never rewrite the file.
function installCodex(file, name = 'ahrefs', body = `url = "${AHREFS_MCP_URL}"\nbearer_token_env_var = "AHREFS_MCP_KEY"\n`) {
  const block = `[mcp_servers.${name}]\n${body}`;
  const existed = fs.existsSync(file);
  const text = existed ? fs.readFileSync(file, 'utf8') : '';
  if (new RegExp(`^\\s*\\[mcp_servers\\.("?)${name}\\1\\]`, 'm').test(text)) return 'unchanged';
  // Another way of defining servers (inline table, sub-tables): appending would make a duplicate key, so leave it for the editor.
  if (/^\s*mcp_servers\s*=/m.test(text) || new RegExp(`^\\s*\\[mcp_servers\\.${name}\\.`, 'm').test(text)) return 'skipped';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text + (text && !text.endsWith('\n') ? '\n' : '') + (text ? '\n' : '') + block);
  return existed ? 'updated' : 'created';
}

const bearer = (v) => ({ Authorization: `Bearer ${v}` });
const KEY_PROMPT = { id: 'ahrefs-mcp-key', type: 'promptString', description: 'Ahrefs MCP key', password: true };

// agent -> { file, env: does the editor have to set AHREFS_MCP_KEY as an environment variable?, install(cwd) }.
// Agents not listed (Windsurf has no project-level MCP file; Cursor etc. are below) are connected by hand: see guides/START-HERE.md.
export const MCP_AGENTS = {
  claude: { file: '.mcp.json', env: false, install: (cwd) => installJson(path.join(cwd, '.mcp.json'), 'mcpServers', ahrefsServer()) },
  cursor: { file: '.cursor/mcp.json', env: true, install: (cwd) => installJson(path.join(cwd, '.cursor', 'mcp.json'), 'mcpServers', { url: AHREFS_MCP_URL, headers: bearer('${env:AHREFS_MCP_KEY}') }) },
  // VS Code (GitHub Copilot) asks for the key once and stores it itself, so no environment variable is needed.
  copilot: {
    file: '.vscode/mcp.json', env: false,
    install: (cwd) => installJson(path.join(cwd, '.vscode', 'mcp.json'), 'servers', { type: 'http', url: AHREFS_MCP_URL, headers: bearer('${input:ahrefs-mcp-key}') }, (cfg) => {
      if (!Array.isArray(cfg.inputs)) cfg.inputs = [];
      if (cfg.inputs.some((i) => i?.id === KEY_PROMPT.id)) return false;
      cfg.inputs.push(KEY_PROMPT);
      return true;
    }),
  },
  codex: { file: '.codex/config.toml', env: true, install: (cwd) => installCodex(path.join(cwd, '.codex', 'config.toml')) },
  gemini: { file: '.gemini/settings.json', env: true, install: (cwd) => installJson(path.join(cwd, '.gemini', 'settings.json'), 'mcpServers', { httpUrl: AHREFS_MCP_URL, headers: bearer('$AHREFS_MCP_KEY') }) },
  opencode: { file: 'opencode.json', env: true, install: (cwd) => installJson(path.join(cwd, 'opencode.json'), 'mcp', { type: 'remote', url: AHREFS_MCP_URL, headers: bearer('{env:AHREFS_MCP_KEY}'), enabled: true }) },
};
// `agents` also covers the shared ".agents" folder that Codex reads.
const ALIASES = { agents: 'codex' };

// Agents whose Ahrefs config needs AHREFS_MCP_KEY as an environment variable.
export const needsEnv = (agents) => [...new Set(agents.map((a) => ALIASES[a] ?? a))].filter((a) => MCP_AGENTS[a]?.env);

// Where each JSON agent keeps its servers (same keys as the installers above).
const JSON_MAP_KEY = { claude: 'mcpServers', cursor: 'mcpServers', copilot: 'servers', gemini: 'mcpServers', opencode: 'mcp' };

// Does this agent's project file have the named server? null when it cannot be told (not plain JSON, or no project file).
export function hasMcpServer(cwd, agent, name) {
  const spec = MCP_AGENTS[ALIASES[agent] ?? agent];
  if (!spec) return null;
  const file = path.join(cwd, spec.file);
  if (!fs.existsSync(file)) return false;
  const text = fs.readFileSync(file, 'utf8');
  if (spec.file.endsWith('.toml')) return new RegExp(`^\\s*\\[mcp_servers\\.("?)${name}\\1\\]`, 'm').test(text);
  try {
    const servers = JSON.parse(text.replace(/^﻿/, ''))?.[JSON_MAP_KEY[ALIASES[agent] ?? agent]];
    return !!servers && typeof servers === 'object' && name in servers;
  } catch { return null; } // not plain JSON: cannot tell, so do not flag it
}
export const hasAhrefsMcp = (cwd, agent) => hasMcpServer(cwd, agent, 'ahrefs');

// Notion's own MCP server. The editor signs in once in their agent (OAuth), so there is no key and no table sharing.
// Only Claude Code, Cursor and Codex (tier 1) get it; the others use a Notion integration secret (NOTION_TOKEN).
export const NOTION_MCP_URL = 'https://mcp.notion.com/mcp';
export const NOTION_MCP_AGENTS = {
  claude: (cwd) => installJson(path.join(cwd, '.mcp.json'), 'mcpServers', { type: 'http', url: NOTION_MCP_URL }, null, 'notion'),
  cursor: (cwd) => installJson(path.join(cwd, '.cursor', 'mcp.json'), 'mcpServers', { url: NOTION_MCP_URL }, null, 'notion'),
  codex: (cwd) => installCodex(path.join(cwd, '.codex', 'config.toml'), 'notion', `url = "${NOTION_MCP_URL}"\n`),
};
export const hasNotionMcp = (cwd, agent) => (NOTION_MCP_AGENTS[ALIASES[agent] ?? agent] ? hasMcpServer(cwd, agent, 'notion') : null);

// Agents set up here that have the Notion MCP added. `agents` null (installs older than cirg.json's agents): every file that has it.
export function notionMcpAgents(cwd, agents) {
  const list = agents ? [...new Set(agents.map((a) => ALIASES[a] ?? a))] : Object.keys(NOTION_MCP_AGENTS);
  return list.filter((a) => hasNotionMcp(cwd, a) === true);
}

export function installNotionMcpFor(cwd, agents) {
  const names = [...new Set(agents.map((a) => ALIASES[a] ?? a))].filter((a) => NOTION_MCP_AGENTS[a]);
  return names.map((agent) => ({ agent, file: MCP_AGENTS[agent].file, result: NOTION_MCP_AGENTS[agent](cwd) }));
}

// Buffer's own MCP server, for the posts job (ADR 0030). Same shape as Notion's: the editor signs in once in the agent, so no key and no header.
// Claude Code, Cursor and Codex only; init and `cirg skills choose` add it when the posts job is chosen, never otherwise.
export const BUFFER_MCP_URL = 'https://mcp.buffer.com/mcp';
export const BUFFER_MCP_AGENTS = {
  claude: (cwd) => installJson(path.join(cwd, '.mcp.json'), 'mcpServers', { type: 'http', url: BUFFER_MCP_URL }, null, 'buffer'),
  cursor: (cwd) => installJson(path.join(cwd, '.cursor', 'mcp.json'), 'mcpServers', { url: BUFFER_MCP_URL }, null, 'buffer'),
  codex: (cwd) => installCodex(path.join(cwd, '.codex', 'config.toml'), 'buffer', `url = "${BUFFER_MCP_URL}"\n`),
};
export const hasBufferMcp = (cwd, agent) => (BUFFER_MCP_AGENTS[ALIASES[agent] ?? agent] ? hasMcpServer(cwd, agent, 'buffer') : null);

// Agents set up here that have the Buffer MCP added. `agents` null (installs older than cirg.json's agents): every file that has it.
export function bufferMcpAgents(cwd, agents) {
  const list = agents ? [...new Set(agents.map((a) => ALIASES[a] ?? a))] : Object.keys(BUFFER_MCP_AGENTS);
  return list.filter((a) => hasBufferMcp(cwd, a) === true);
}

export function installBufferMcpFor(cwd, agents) {
  const names = [...new Set(agents.map((a) => ALIASES[a] ?? a))].filter((a) => BUFFER_MCP_AGENTS[a]);
  return names.map((agent) => ({ agent, file: MCP_AGENTS[agent].file, result: BUFFER_MCP_AGENTS[agent](cwd) }));
}

// The key as saved in .env (not the shell's), to compare with what the agent sees.
export function keyInFile(cwd) {
  const file = path.join(cwd, '.env');
  return fs.existsSync(file) ? parseEnv(fs.readFileSync(file, 'utf8')).AHREFS_MCP_KEY : undefined;
}

// Install for the chosen agents. Returns [{ agent, file, result, env }], where result is created|updated|unchanged|skipped.
export function installAhrefsMcpFor(cwd, agents) {
  const names = [...new Set(agents.map((a) => ALIASES[a] ?? a))].filter((a) => MCP_AGENTS[a]);
  return names.map((agent) => ({ agent, file: MCP_AGENTS[agent].file, env: MCP_AGENTS[agent].env, result: MCP_AGENTS[agent].install(cwd) }));
}

export const installAhrefsMcp = (cwd) => MCP_AGENTS.claude.install(cwd);
export const installAhrefsMcpCursor = (cwd) => MCP_AGENTS.cursor.install(cwd);

export default async function mcp({ args, flags, cwd }) {
  const [sub] = args;
  if (sub === 'ahrefs-header') {
    const key = loadEnv(cwd).AHREFS_MCP_KEY;
    if (!key) { console.error('AHREFS_MCP_KEY is not in .env, so the Ahrefs MCP has no key. Say "connect ahrefs" (or run: npm run cirg:auth -- --serve ahrefs) and restart your agent.'); return 1; }
    process.stdout.write(JSON.stringify({ Authorization: `Bearer ${key}` }));
    return 0;
  }
  if (sub === 'env') {
    if (flags?.remove) {
      removeAgentEnv();
      console.log('✓ Removed AHREFS_MCP_KEY from your account. Quit and reopen your agent.');
      return 0;
    }
    const r = setAgentEnv(cwd, keyInFile(cwd));
    if (!r.ok) { console.error(`✗ ${r.reason} Say "connect ahrefs" to save the key first.`); return 1; }
    console.log(`✓ Ahrefs key set for your agents (${r.done.join('; ')}). Quit and reopen your agent so it sees it.`);
    return 0;
  }
  if (sub === 'buffer') {
    // Add Buffer's server for the posts job: the agents named, or the ones set up here.
    const agents = args.slice(1).length ? args.slice(1) : readAgents(cwd) ?? Object.keys(BUFFER_MCP_AGENTS);
    console.log(JSON.stringify(installBufferMcpFor(cwd, agents), null, 2));
    return 0;
  }
  if (sub === 'install') {
    const agents = args.slice(1).length ? args.slice(1) : Object.keys(MCP_AGENTS);
    // One list, as before: the Ahrefs entries, then the Notion ones (marked server: 'notion').
    console.log(JSON.stringify([...installAhrefsMcpFor(cwd, agents), ...installNotionMcpFor(cwd, agents).map((m) => ({ ...m, server: 'notion' }))], null, 2));
    return 0;
  }
  throw new Error('Usage: cirg mcp ahrefs-header | install [claude cursor copilot codex gemini opencode] (adds Ahrefs, and Notion for claude, cursor, codex) | buffer [claude cursor codex] | env [--remove]');
}
