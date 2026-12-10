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
