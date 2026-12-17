import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { installBufferMcpFor, installNotionMcpFor, installAhrefsMcpFor, hasBufferMcp, bufferMcpAgents, BUFFER_MCP_URL } from '../src/commands/mcp.mjs';
import { check } from '../src/commands/check.mjs';
import { doctor, format } from '../src/commands/doctor.mjs';
import { installAgentFiles } from '../src/agent-files.mjs';
import { resolveJobs, writeChosen, writeConfig, readChosen, servicesFor } from '../src/chosen.mjs';
import skillsCommand from '../src/commands/skills.mjs';
import mcp from '../src/commands/mcp.mjs';
import init from '../src/commands/init.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-buffer-mcp-'));
const read = (d, f) => fs.readFileSync(path.join(d, f), 'utf8');
const POSTS = 'cirg-schedule-posts';

async function capture(fn) {
  const log = console.log; const err = console.error;
  let printed = '';
  console.log = (s) => { printed += s + '\n'; };
  console.error = () => {};
  try { return { code: await fn(), printed }; } finally { console.log = log; console.error = err; }
}

test('the URL is the one in the research notes', () => {
  assert.equal(BUFFER_MCP_URL, 'https://mcp.buffer.com/mcp');
});

test('installBufferMcpFor: only Claude Code, Cursor and Codex get the Buffer MCP, with no secret; idempotent; other servers kept', () => {
  const d = tmp();
  installAhrefsMcpFor(d, ['claude', 'cursor', 'codex']);
  installNotionMcpFor(d, ['claude', 'cursor', 'codex']);
  const first = installBufferMcpFor(d, ['claude', 'cursor', 'agents', 'gemini', 'copilot']);
  assert.deepEqual(first.map((r) => [r.agent, r.result]), [['claude', 'updated'], ['cursor', 'updated'], ['codex', 'updated']]);
  assert.deepEqual(JSON.parse(read(d, '.mcp.json')).mcpServers.buffer, { type: 'http', url: BUFFER_MCP_URL });
  assert.deepEqual(JSON.parse(read(d, '.cursor/mcp.json')).mcpServers.buffer, { url: BUFFER_MCP_URL });
  assert.deepEqual(Object.keys(JSON.parse(read(d, '.mcp.json')).mcpServers), ['ahrefs', 'notion', 'buffer']);
  assert.match(read(d, '.codex/config.toml'), /\[mcp_servers\.notion\][\s\S]*\n\[mcp_servers\.buffer\]\nurl = "https:\/\/mcp\.buffer\.com\/mcp"\n$/);
  for (const f of ['.mcp.json', '.cursor/mcp.json', '.codex/config.toml']) {
    assert.doesNotMatch(read(d, f).split(/buffer/)[1] ?? '', /bearer|token|key|header/i, `${f}: no secret next to buffer`);
  }
  assert.ok(installBufferMcpFor(d, ['claude', 'cursor', 'codex']).every((r) => r.result === 'unchanged'));
  assert.equal(hasBufferMcp(d, 'codex'), true);
  assert.equal(hasBufferMcp(d, 'gemini'), null, 'not a Buffer MCP agent');
  assert.deepEqual(bufferMcpAgents(d, ['gemini', 'cursor']), ['cursor']);
});

test('posts is a job with aliases, needs no key, and is not in the old "keep everything" lists by accident', () => {
  for (const alias of ['posts', 'social', 'buffer']) assert.deepEqual(resolveJobs([alias]), [POSTS]);
  assert.ok(resolveJobs(['all']).includes(POSTS));
  assert.deepEqual(servicesFor([POSTS]), []);
  assert.throws(() => resolveJobs(['nope']), /posts/);
});

test('init without the posts job adds no Buffer server; with it, adds one and says so', async () => {
  const none = tmp();
  await capture(() => init({ flags: { agent: 'cursor', 'no-install': true }, cwd: none }));
  assert.equal(hasBufferMcp(none, 'cursor'), false);
  assert.equal('buffer' in JSON.parse(read(none, '.cursor/mcp.json')).mcpServers, false);

  const other = tmp();
  writeChosen(other, ['cirg-image-edit']);
  await capture(() => init({ flags: { agent: 'claude', 'no-install': true }, cwd: other }));
  assert.equal(hasBufferMcp(other, 'claude'), false);

  const d = tmp();
  writeChosen(d, [POSTS]);
  const r = await capture(() => init({ flags: { agent: 'cursor', 'no-install': true }, cwd: d }));
  assert.equal(r.code, 0);
  assert.equal(JSON.parse(read(d, '.cursor/mcp.json')).mcpServers.buffer.url, BUFFER_MCP_URL);
  assert.match(r.printed, /Added the Buffer MCP to \.cursor\/mcp\.json/);
  assert.match(r.printed, /cirg-schedule-posts/);
  const again = await capture(() => init({ flags: { agent: 'cursor', 'no-install': true }, cwd: d }));
  assert.doesNotMatch(again.printed, /Added the Buffer MCP/, 'idempotent');
});

test('init installs the posts skill in both skill folders, whatever the job', async () => {
  const d = tmp();
  await capture(() => init({ flags: { agent: 'claude', 'no-install': true }, cwd: d }));
  for (const dir of ['.agents/skills', '.claude/skills']) {
    assert.match(read(d, `${dir}/${POSTS}/SKILL.md`).replace(/\r\n/g, '\n'), new RegExp(`^---\\nname: ${POSTS}\\n`)); // CRLF-tolerant: git autocrlf on Windows
  }
});

test('skills choose posts adds the Buffer server for the agents set up (init runs before the job question)', async () => {
  const d = tmp();
  await capture(() => init({ flags: { agent: 'claude', 'no-install': true }, cwd: d }));
  assert.equal(hasBufferMcp(d, 'claude'), false);
  const r = await capture(() => skillsCommand({ args: ['choose', 'keywords,', 'social'], cwd: d }));
  assert.equal(r.code, 0);
  assert.deepEqual(readChosen(d), ['cirg-keyword-research', POSTS]);
  assert.equal(hasBufferMcp(d, 'claude'), true);
  assert.match(r.printed, /Added the Buffer MCP to \.mcp\.json/);
  const other = tmp();
  await capture(() => init({ flags: { agent: 'claude', 'no-install': true }, cwd: other }));
  await capture(() => skillsCommand({ args: ['choose', 'images'], cwd: other }));
  assert.equal(hasBufferMcp(other, 'claude'), false, 'no posts job, no Buffer server');
});

test('skills choose posts on an agent without an MCP file says so and writes nothing', async () => {
  const d = tmp();
  await capture(() => init({ flags: { agent: 'gemini', 'no-install': true }, cwd: d }));
  const r = await capture(() => skillsCommand({ args: ['choose', 'posts'], cwd: d }));
  assert.equal(r.code, 0);
  assert.match(r.printed, /Claude Code, Codex or Cursor/);
  assert.equal(fs.existsSync(path.join(d, '.mcp.json')), false);
});

test('mcp buffer: installs for the agents named, or the ones set up here', async () => {
  const d = tmp();
  writeConfig(d, { agents: ['cursor', 'gemini'] });
  const r = await capture(() => mcp({ args: ['buffer'], flags: {}, cwd: d }));
  assert.equal(r.code, 0);
  assert.deepEqual(JSON.parse(r.printed).map((m) => [m.agent, m.result]), [['cursor', 'created']]);
  const named = await capture(() => mcp({ args: ['buffer', 'claude'], flags: {}, cwd: d }));
  assert.deepEqual(JSON.parse(named.printed).map((m) => [m.agent, m.result]), [['claude', 'created']]);
});

test('check: the posts job is READY with the server entry, and never claims the sign-in', async () => {
  const d = tmp();
  writeConfig(d, { agents: ['claude'] });
  const without = await check(POSTS, { cwd: d, offline: true, env: {} });
  assert.equal(without.ok, false);
  assert.match(without.mcp.issues[0].fix, /cirg:mcp -- buffer/);
  installBufferMcpFor(d, ['claude']);
  const ok = await check(POSTS, { cwd: d, offline: true, env: {} });
  assert.equal(ok.ok, true);
  assert.equal(ok.notVerified[0].service, 'buffer');
  assert.match(ok.notVerified[0].warning, /Not confirmed/);
});

async function postsDoctor(agents, withServer) {
  const d = tmp();
  fs.mkdirSync(path.join(d, '.claude', 'skills', 'cirg-setup'), { recursive: true });
  fs.writeFileSync(path.join(d, '.claude', 'skills', 'cirg-setup', 'SKILL.md'), 'x');
  installAgentFiles(d, agents);
  fs.writeFileSync(path.join(d, '.gitignore'), '.env\n');
  writeConfig(d, { agents, skills: [POSTS] });
  if (withServer) installBufferMcpFor(d, agents);
  const report = await doctor({ cwd: d, offline: true, env: {}, latest: null });
  return { report, text: format(report), posts: report.skills.find((s) => s.skill === POSTS) };
}

test('doctor: posts READY with the server entry; NOT READY with one fix without it', async () => {
  const ok = await postsDoctor(['claude'], true);
  assert.equal(ok.posts.ready, true);
  assert.equal(ok.report.ready, true);
  assert.match(ok.text, /✓ READY\s+Posts/);
  assert.doesNotMatch(ok.text, /signed in|sign-in is/i, 'the doctor does not claim the sign-in');

  const missing = await postsDoctor(['claude'], false);
  assert.equal(missing.posts.ready, false);
  assert.equal(missing.posts.issues.length, 1);
  assert.match(missing.posts.issues[0].fix, /cirg:mcp -- buffer/);
  assert.match(missing.text, /✗ NOT READY\s+Posts/);
});

test('doctor: posts on another agent is NOT READY with "use Claude Code, Codex or Cursor"', async () => {
  const r = await postsDoctor(['gemini'], true);
  assert.equal(r.posts.ready, false);
  assert.equal(r.posts.issues.length, 1);
  assert.match(r.posts.issues[0].fix, /Use Claude Code, Codex or Cursor/);
});

test('doctor: one tier-1 agent with the entry is enough when others are set up too', async () => {
  const d = tmp();
  writeConfig(d, { agents: ['claude', 'gemini'] });
  installBufferMcpFor(d, ['claude']);
  assert.equal((await check(POSTS, { cwd: d, offline: true, env: {} })).ok, true);
});

test('init copies the team-lead Buffer guide into the work folder', async () => {
  const d = tmp();
  await capture(() => init({ flags: { agent: 'claude', 'no-install': true }, cwd: d }));
  const guide = read(d, 'guides/BUFFER-SETUP.md');
  for (const word of ['Team', 'YouTube', 'schedule', 'Invite']) assert.match(guide, new RegExp(word));
});
