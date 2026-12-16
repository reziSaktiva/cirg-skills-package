import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { setAgentEnv, removeAgentEnv, writeProfileBlock, removeProfileBlock, readKeySh, launchAgentPlist } from '../src/os-env.mjs';
import { ahrefsMcpStatus } from '../src/commands/check.mjs';
import { installAhrefsMcpFor, hasAhrefsMcp, needsEnv } from '../src/commands/mcp.mjs';
import { readAgents, writeConfig, writeChosen } from '../src/chosen.mjs';
import init from '../src/commands/init.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));
const KEY = 'ahrefs-test-key-123';

test('Windows: the key goes to the user environment through the child env, never on the command line', () => {
  const calls = [];
  const spawn = (cmd, args, opts) => { calls.push({ cmd, args, opts }); return { status: 0 }; };
  const r = setAgentEnv(tmp(), KEY, { platform: 'win32', spawn });
  assert.equal(r.ok, true);
  assert.equal(calls[0].cmd, 'powershell');
  assert.ok(!JSON.stringify(calls[0].args).includes(KEY), 'value not in argv');
  assert.equal(calls[0].opts.env.CIRG_VALUE, KEY);
  assert.match(calls[0].args.at(-1), /SetEnvironmentVariable\('AHREFS_MCP_KEY', \$env:CIRG_VALUE, 'User'\)/);
  assert.equal(setAgentEnv(tmp(), KEY, { platform: 'win32', spawn: () => ({ status: 1 }) }).ok, false);
  assert.equal(setAgentEnv(tmp(), undefined, { platform: 'win32', spawn }).ok, false, 'no key in .env');
});

test('macOS: launchctl now, a LaunchAgent and a ~/.zprofile block that read .env; remove undoes them', () => {
  const home = tmp();
  const work = tmp();
  fs.writeFileSync(path.join(home, '.zprofile'), 'export PATH=/x:$PATH\n');
  const calls = [];
  const spawn = (cmd, args, opts) => { calls.push({ cmd, args, opts }); return { status: 0 }; };
  const r = setAgentEnv(work, KEY, { platform: 'darwin', home, spawn });
  assert.equal(r.ok, true);
  assert.ok(!JSON.stringify(calls.map((c) => c.args)).includes(KEY));
  const plist = fs.readFileSync(path.join(home, 'Library/LaunchAgents/com.cookitrealgood.cirg-env.plist'), 'utf8');
  assert.ok(!plist.includes(KEY), 'the LaunchAgent reads .env, it does not hold the key');
  assert.ok(plist.includes(path.join(work, '.env').replace(/&/g, '&amp;')));
  const prof = fs.readFileSync(path.join(home, '.zprofile'), 'utf8');
  assert.match(prof, /^export PATH=\/x:\$PATH\n\n# cirg:begin/);
  assert.ok(!prof.includes(KEY));
  setAgentEnv(work, KEY, { platform: 'darwin', home, spawn });
  assert.equal(fs.readFileSync(path.join(home, '.zprofile'), 'utf8').split('cirg:begin').length, 2, 'no duplicate block');
  removeAgentEnv({ platform: 'darwin', home, spawn });
  assert.equal(fs.readFileSync(path.join(home, '.zprofile'), 'utf8'), 'export PATH=/x:$PATH\n');
  assert.ok(!fs.existsSync(path.join(home, 'Library/LaunchAgents/com.cookitrealgood.cirg-env.plist')));
});

test('Linux: a ~/.profile block; a second work folder replaces the first', () => {
  const home = tmp();
  setAgentEnv(tmp(), KEY, { platform: 'linux', home });
  const b = tmp();
  assert.equal(writeProfileBlock(path.join(home, '.profile'), path.join(b, '.env')), 'updated');
  const text = fs.readFileSync(path.join(home, '.profile'), 'utf8');
  assert.equal(text.split('cirg:begin').length, 2);
  assert.ok(text.includes(path.join(b, '.env')));
  assert.equal(removeProfileBlock(path.join(home, '.profile')), true);
  assert.equal(fs.readFileSync(path.join(home, '.profile'), 'utf8'), '');
});

const hasSh = spawnSync('sh', ['-c', 'exit 0']).status === 0;
test('the shell snippet reads the last key from .env, quoted or not, with CRLF and a quote in the path', { skip: !hasSh && 'no sh here' }, () => {
  const dir = path.join(tmp(), "it's here");
  fs.mkdirSync(dir);
  const file = path.join(dir, '.env');
  // sh on Windows (Git Bash) wants forward slashes.
  const shPath = file.replace(/\\/g, '/');
  for (const [text, want] of [
    [`NOTION_TOKEN=x\nAHREFS_MCP_KEY=${KEY}\n`, KEY],
    [`AHREFS_MCP_KEY=old\r\nAHREFS_MCP_KEY="${KEY}"\r\n`, KEY],
    [`  AHREFS_MCP_KEY = '${KEY}'\n`, KEY],
    ['NOTION_TOKEN=x\n', ''],
  ]) {
    fs.writeFileSync(file, text);
    const out = spawnSync('sh', ['-c', readKeySh(shPath)], { encoding: 'utf8' });
    assert.equal(out.stdout.trim(), want, JSON.stringify(text));
  }
  assert.match(launchAgentPlist(shPath), /RunAtLoad/);
});

test('ahrefsMcpStatus: missing config, missing or old key for agents that cannot read .env, and a clean pass', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, '.env'), `AHREFS_MCP_KEY=${KEY}\n`);
  let s = ahrefsMcpStatus(d, { agents: ['claude', 'cursor'], seen: undefined });
  assert.equal(s.issues.length, 2);
  assert.match(s.issues[0].what, /not added for claude, cursor/);
  assert.match(s.issues[0].fix, /cirg:mcp -- install claude cursor/);
  assert.match(s.issues[1].what, /not set for cursor/);
  installAhrefsMcpFor(d, ['claude', 'cursor']);
  assert.equal(hasAhrefsMcp(d, 'cursor'), true);
  s = ahrefsMcpStatus(d, { agents: ['claude', 'cursor'], seen: 'old-key' });
  assert.equal(s.env, 'outdated');
  assert.ok(!JSON.stringify(s).includes(KEY) && !JSON.stringify(s).includes('old-key'), 'never prints a key');
  s = ahrefsMcpStatus(d, { agents: ['claude', 'cursor'], seen: KEY });
  assert.deepEqual(s.issues, []);
  assert.equal(s.env, 'ok');
  assert.deepEqual(ahrefsMcpStatus(d, { agents: ['claude'], seen: undefined }).issues, [], 'Claude reads .env itself');
  assert.equal(ahrefsMcpStatus(d, { agents: ['windsurf'], seen: undefined }).manual[0], 'windsurf');
  assert.deepEqual(needsEnv(['agents', 'claude', 'copilot', 'gemini']), ['codex', 'gemini']);
});

test('ahrefsMcpStatus: an older install without agents in cirg.json checks the files that exist', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, '.env'), `AHREFS_MCP_KEY=${KEY}\n`);
  installAhrefsMcpFor(d, ['codex']);
  const s = ahrefsMcpStatus(d, { agents: readAgents(d), seen: undefined });
  assert.deepEqual(s.agents, ['codex']);
  assert.equal(s.env, 'missing');
});

test('init remembers every agent it set up in cirg.json, keeping the chosen skills', async () => {
  const d = tmp();
  writeChosen(d, ['cirg-image-edit']);
  const log = console.log;
  console.log = () => {};
  try {
    await init({ flags: { agent: 'cursor', 'no-install': true }, cwd: d });
    await init({ flags: { agent: 'codex', 'no-install': true }, cwd: d });
  } finally { console.log = log; }
  assert.deepEqual(readAgents(d), ['cursor', 'codex']);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(d, 'cirg.json'), 'utf8')).skills, ['cirg-image-edit']);
  writeConfig(d, { agents: 'bad' });
  assert.equal(readAgents(d), null);
});
