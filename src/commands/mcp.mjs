// The Ahrefs MCP connection for the agent. The key stays in .env (never in a config file).
//   cirg mcp ahrefs-header   print {"Authorization":"Bearer <key>"} from .env: Claude Code runs it as the MCP server's headersHelper
//   cirg mcp install         add the "ahrefs" server to .mcp.json (keeps every other entry)
// Only the agent's own MCP client talks to Ahrefs. This command never calls Ahrefs: its terms do not permit scripts to use the MCP endpoint.
import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from '../env.mjs';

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

export function installAhrefsMcp(cwd) {
  const file = path.join(cwd, '.mcp.json');
  let cfg = {};
  const existed = fs.existsSync(file);
  if (existed) {
    try { cfg = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')); } catch { return 'skipped'; }
  }
  if (cfg.mcpServers != null && typeof cfg.mcpServers !== 'object') return 'skipped';
  const servers = (cfg.mcpServers ??= {});
  const next = ahrefsServer();
  if (JSON.stringify(servers.ahrefs) === JSON.stringify(next)) return 'unchanged';
  servers.ahrefs = next;
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n');
  return existed ? 'updated' : 'created';
}

export default async function mcp({ args, cwd }) {
  const [sub] = args;
  if (sub === 'ahrefs-header') {
    const key = loadEnv(cwd).AHREFS_MCP_KEY;
    if (!key) { console.error('AHREFS_MCP_KEY is not in .env. Say "connect ahrefs" and your agent will open a form to connect it.'); return 1; }
    process.stdout.write(JSON.stringify({ Authorization: `Bearer ${key}` }));
    return 0;
  }
  if (sub === 'install') { console.log(JSON.stringify({ mcpJson: installAhrefsMcp(cwd) })); return 0; }
  throw new Error('Usage: cirg mcp ahrefs-header | install');
}
