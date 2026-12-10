import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import mcp, { installAhrefsMcp, installAhrefsMcpCursor } from '../src/commands/mcp.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-mcp-'));

test('installAhrefsMcp: creates .mcp.json, keeps other servers, is idempotent, holds no secret', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, '.env'), 'AHREFS_MCP_KEY=secret-123\n');
  assert.equal(installAhrefsMcp(dir), 'created');
  const raw = fs.readFileSync(path.join(dir, '.mcp.json'), 'utf8');
  assert.ok(!raw.includes('secret-123'));
  assert.ok(JSON.parse(raw).mcpServers.ahrefs.url.includes('tools=keywords-explorer'));
  assert.equal(installAhrefsMcp(dir), 'unchanged');
  fs.writeFileSync(path.join(dir, '.mcp.json'), JSON.stringify({ mcpServers: { other: { url: 'x' } } }));
  assert.equal(installAhrefsMcp(dir), 'updated');
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(dir, '.mcp.json'), 'utf8')).mcpServers), ['other', 'ahrefs']);
});

test('mcp ahrefs-header: prints the bearer header from .env, fails without a key', async () => {
  const dir = tmp();
  const write = process.stdout.write.bind(process.stdout);
  let printed = '';
  process.stdout.write = (c) => { printed += c; return true; };
  const err = console.error; console.error = () => {};
  try {
    assert.equal(await mcp({ args: ['ahrefs-header'], cwd: dir }), 1);
    fs.writeFileSync(path.join(dir, '.env'), 'AHREFS_MCP_KEY=k1\n');
    assert.equal(await mcp({ args: ['ahrefs-header'], cwd: dir }), 0);
  } finally { process.stdout.write = write; console.error = err; }
  assert.deepEqual(JSON.parse(printed), { Authorization: 'Bearer k1' });
});

test('installAhrefsMcpCursor: writes .cursor/mcp.json with the env variable, no secret', () => {
  const dir = tmp();
  assert.equal(installAhrefsMcpCursor(dir), 'created');
  const cfg = JSON.parse(fs.readFileSync(path.join(dir, '.cursor', 'mcp.json'), 'utf8'));
  assert.equal(cfg.mcpServers.ahrefs.headers.Authorization, 'Bearer ${env:AHREFS_MCP_KEY}');
  assert.equal(installAhrefsMcpCursor(dir), 'unchanged');
});

import { installAhrefsMcpFor, MCP_AGENTS } from '../src/commands/mcp.mjs';

test('installAhrefsMcpFor: every agent gets its own file, no secret, idempotent, existing entries kept', () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, '.vscode'));
  fs.writeFileSync(path.join(dir, '.vscode', 'mcp.json'), JSON.stringify({ servers: { other: { url: 'x' } }, inputs: [{ id: 'mine', type: 'promptString' }] }));
  fs.mkdirSync(path.join(dir, '.codex'));
  fs.writeFileSync(path.join(dir, '.codex', 'config.toml'), 'model = "x"');
  const all = Object.keys(MCP_AGENTS);
  const first = installAhrefsMcpFor(dir, all);
  assert.deepEqual(first.map((r) => r.agent), all);
  assert.ok(first.every((r) => r.result === 'created' || r.result === 'updated'));
  const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  for (const f of ['.mcp.json', '.cursor/mcp.json', '.vscode/mcp.json', '.codex/config.toml', '.gemini/settings.json', 'opencode.json']) assert.ok(!read(f).includes('secret'), f);
  const vs = JSON.parse(read('.vscode/mcp.json'));
  assert.deepEqual(Object.keys(vs.servers), ['other', 'ahrefs']);
  assert.deepEqual(vs.inputs.map((i) => i.id), ['mine', 'ahrefs-mcp-key']);
  assert.equal(vs.servers.ahrefs.headers.Authorization, 'Bearer ${input:ahrefs-mcp-key}');
  assert.match(read('.codex/config.toml'), /^model = "x"\n\n\[mcp_servers\.ahrefs\]\nurl = .*\nbearer_token_env_var = "AHREFS_MCP_KEY"\n$/);
  assert.equal(JSON.parse(read('opencode.json')).mcp.ahrefs.type, 'remote');
  assert.equal(JSON.parse(read('.gemini/settings.json')).mcpServers.ahrefs.httpUrl.startsWith('https://api.ahrefs.com/mcp/mcp'), true);
  assert.ok(installAhrefsMcpFor(dir, all).every((r) => r.result === 'unchanged'));
  assert.deepEqual(installAhrefsMcpFor(dir, ['agents', 'codex', 'windsurf']).map((r) => r.agent), ['codex'], 'agents maps to codex; windsurf has no project file');
});

test('installAhrefsMcpFor: a file that is not valid JSON is left alone', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'opencode.json'), '{ not json');
  assert.equal(installAhrefsMcpFor(dir, ['opencode'])[0].result, 'skipped');
  assert.equal(fs.readFileSync(path.join(dir, 'opencode.json'), 'utf8'), '{ not json');
});

test('installAhrefsMcpFor: a Codex config with its own mcp_servers layout is left alone and reported skipped', () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, '.codex'));
  const f = path.join(dir, '.codex', 'config.toml');
  fs.writeFileSync(f, 'mcp_servers = { ahrefs = { url = "x" } }\n');
  assert.equal(installAhrefsMcpFor(dir, ['codex'])[0].result, 'skipped');
  assert.equal(fs.readFileSync(f, 'utf8'), 'mcp_servers = { ahrefs = { url = "x" } }\n');
});
