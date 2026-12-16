import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { installNotionMcpFor, installAhrefsMcpFor, hasNotionMcp, notionMcpAgents, NOTION_MCP_URL } from '../src/commands/mcp.mjs';
import { check, notionRoute } from '../src/commands/check.mjs';
import { buildRun } from '../src/keywords/run.mjs';
import keywords from '../src/commands/keywords.mjs';
import notion from '../src/commands/notion.mjs';
import init from '../src/commands/init.mjs';
import { writeConfig } from '../src/chosen.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-notion-mcp-'));
const read = (d, f) => fs.readFileSync(path.join(d, f), 'utf8');
const ID = 'a'.repeat(32);

// Run a command and collect what it prints as JSON.
async function capture(fn) {
  const log = console.log; const err = console.error;
  let printed = '';
  console.log = (s) => { printed += s + '\n'; };
  console.error = () => {};
  try { return { code: await fn(), printed, json: (() => { try { return JSON.parse(printed); } catch { return null; } })() }; } finally { console.log = log; console.error = err; }
}

test('installNotionMcpFor: only Claude Code, Cursor and Codex get the Notion MCP, with no secret; idempotent; Ahrefs kept', () => {
  const d = tmp();
  installAhrefsMcpFor(d, ['claude', 'cursor', 'codex']);
  const first = installNotionMcpFor(d, ['claude', 'cursor', 'agents', 'gemini', 'copilot']);
  assert.deepEqual(first.map((r) => [r.agent, r.result]), [['claude', 'updated'], ['cursor', 'updated'], ['codex', 'updated']]);
  assert.deepEqual(JSON.parse(read(d, '.mcp.json')).mcpServers.notion, { type: 'http', url: NOTION_MCP_URL });
  assert.deepEqual(Object.keys(JSON.parse(read(d, '.cursor/mcp.json')).mcpServers), ['ahrefs', 'notion']);
  assert.match(read(d, '.codex/config.toml'), /\[mcp_servers\.ahrefs\][\s\S]*\n\[mcp_servers\.notion\]\nurl = "https:\/\/mcp\.notion\.com\/mcp"\n$/);
  assert.ok(installNotionMcpFor(d, ['claude', 'cursor', 'codex']).every((r) => r.result === 'unchanged'));
  assert.equal(hasNotionMcp(d, 'codex'), true);
  assert.equal(hasNotionMcp(d, 'gemini'), null, 'not a Notion MCP agent');
  assert.deepEqual(notionMcpAgents(d, ['gemini', 'cursor']), ['cursor']);
});

test('init adds the Notion MCP for the agent it sets up', async () => {
  const d = tmp();
  const r = await capture(() => init({ flags: { agent: 'cursor', 'no-install': true }, cwd: d }));
  assert.equal(r.code, 0);
  assert.equal(JSON.parse(read(d, '.cursor/mcp.json')).mcpServers.notion.url, NOTION_MCP_URL);
  assert.match(r.printed, /Added the Notion MCP to \.cursor\/mcp\.json/);
});

test('check: no token + Notion MCP = ready once the table is saved; the token route is unchanged', async () => {
  const d = tmp();
  writeConfig(d, { agents: ['claude'] });
  assert.equal(notionRoute(d, {}), null, 'nothing set up');
  installNotionMcpFor(d, ['claude']);
  assert.equal(notionRoute(d, {}), 'mcp');
  const noTable = await check('cirg-keyword-research', { cwd: d, offline: true, env: {} });
  assert.deepEqual(noTable.missing.find((m) => m.service === 'notion').vars, ['NOTION_KEYWORDS_DB']);
  assert.match(noTable.missing.find((m) => m.service === 'notion').fix, /cirg:notion -- table/);
  const ok = await check('cirg-keyword-research', { cwd: d, offline: false, env: { NOTION_KEYWORDS_DB: ID } });
  assert.equal(ok.notion, 'mcp');
  assert.equal(ok.missing.some((m) => m.service === 'notion'), false);
  assert.equal(ok.invalid.some((m) => m.service === 'notion'), false, 'no live call without a token');
  assert.equal(ok.notVerified[0].service, 'notion');
  const draft = await check('cirg-create-recipe-draft', { cwd: d, offline: true, env: { NOTION_KEYWORDS_DB: ID } });
  assert.deepEqual(draft.optional.find((o) => o.service === 'notion'), { service: 'notion', status: 'ready', via: 'mcp', confirmed: false });
  const token = await check('cirg-keyword-research', { cwd: d, offline: true, env: { NOTION_TOKEN: 't' } });
  assert.equal(token.notion, 'token');
  assert.deepEqual(token.missing.find((m) => m.service === 'notion').vars, ['NOTION_KEYWORDS_DB'], 'token route still needs both fields');
});

test('notion table: saves the ID from a link; a bad link is refused', async () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, '.env'), 'OTHER=1\n');
  const ok = await capture(() => notion({ args: ['table', `https://www.notion.so/team/Keywords-${ID}?v=${'b'.repeat(32)}`], cwd: d }));
  assert.equal(ok.code, 0);
  assert.equal(read(d, '.env'), `OTHER=1\nNOTION_KEYWORDS_DB=${ID}\n`);
  const bad = await capture(() => notion({ args: ['table', 'https://example.com/x'], cwd: d }));
  assert.equal(bad.code, 1);
});

const fakeAhrefs = () => ({
  async overview(list, iso) {
    const data = { US: { 'beef stew': { sv: 5000, kd: 20, history: [] }, 'apple salad': { sv: 3000, kd: 10, history: [] } } };
    return { ok: true, byKeyword: new Map(list.map((k) => [k, data[iso]?.[k] ?? { sv: null, kd: null, history: [] }])) };
  },
});

async function runFolder() {
  const d = tmp();
  fs.writeFileSync(path.join(d, '.env'), `NOTION_KEYWORDS_DB=${ID}\n`);
  const dir = path.join(d, 'projects', 'keyword-research', 'r1');
  fs.mkdirSync(dir, { recursive: true });
  const run = await buildRun({ ahrefs: fakeAhrefs(), keywords: ['beef stew', 'apple salad'] });
  fs.writeFileSync(path.join(dir, 'run.json'), JSON.stringify(run));
  fs.writeFileSync(path.join(dir, 'decisions.json'), JSON.stringify({ approved: ['beef stew', 'apple salad'] }));
  return { d, dir, runFile: 'projects/keyword-research/r1/run.json', decisions: 'projects/keyword-research/r1/decisions.json' };
}

test('keywords notion without a token: first says what to read (exit 5), then turns the found rows into writes', async () => {
  const { d, dir, runFile, decisions } = await runFolder();
  const first = await capture(() => keywords({ args: ['notion', runFile, decisions], flags: {}, cwd: d }));
  assert.equal(first.code, 5);
  assert.equal(first.json.step, 'read');
  assert.deepEqual(first.json.keywords, ['beef stew', 'apple salad']);
  assert.equal(first.json.foundFile, 'projects/keyword-research/r1/notion-found.json');
  assert.equal(first.json.table, `https://www.notion.so/${ID}`);
  assert.ok('Country (Ahref)' in first.json.format.columns);

  fs.writeFileSync(path.join(dir, 'notion-found.json'), JSON.stringify({
    columns: { 'Focus Keyword': 'title', KD: 'number', SV: 'number', 'Country (Ahref)': 'multi_select', Note: 'text' },
    countryOptions: ['USA', 'UK'],
    rows: { 'Beef Stew': { page: 'page-1', KD: 50, SV: 100, 'Country (Ahref)': ['UK'], Note: 'old note' }, 'apple salad': null },
  }));
  const second = await capture(() => keywords({ args: ['notion', runFile, decisions], flags: { found: first.json.foundFile }, cwd: d }));
  assert.equal(second.code, 0);
  assert.equal(second.json.step, 'write');
  const [update, create] = second.json.writes;
  assert.equal(update.action, 'update');
  assert.equal(update.page, 'page-1');
  assert.equal(update.keyword, 'Beef Stew');
  assert.deepEqual(update.set['Country (Ahref)'], ['USA']);
  assert.equal(update.set.KD, 20);
  assert.match(update.set.Note, /^old note\nPrevious values: KD 50, SV 100, Country UK \(replaced \d{4}-\d{2}-\d{2}\)\.$/);
  assert.deepEqual(create, { keyword: 'apple salad', action: 'create', set: { KD: 10, SV: 3000, 'Country (Ahref)': ['USA'], 'Focus Keyword': 'apple salad' } });
  assert.deepEqual(second.json.results.map((r) => r.result), ['To update', 'To create']);
});

test('keywords notion with --found: a keyword missing from the file fails; a table with a wrong column stops', async () => {
  const { d, dir, runFile, decisions } = await runFolder();
  const cols = { 'Focus Keyword': 'title', KD: 'number', SV: 'number', 'Country (Ahref)': 'multi_select', Note: 'text' };
  fs.writeFileSync(path.join(dir, 'f.json'), JSON.stringify({ columns: cols, countryOptions: ['USA'], rows: { 'beef stew': null } }));
  const r = await capture(() => keywords({ args: ['notion', runFile, decisions], flags: { found: 'projects/keyword-research/r1/f.json' }, cwd: d }));
  assert.equal(r.code, 1);
  assert.match(r.json.results[1].result, /^Failed: "apple salad" is not in the found file/);
  assert.equal(r.json.writes.length, 1);
  fs.writeFileSync(path.join(dir, 'f.json'), JSON.stringify({ columns: { ...cols, KD: 'text' }, rows: {} }));
  await assert.rejects(() => keywords({ args: ['notion', runFile, decisions], flags: { found: 'projects/keyword-research/r1/f.json' }, cwd: d }), /The column "KD" must be type number/);
});

test('keywords related-notion without a token: asks to read, asks add-or-replace (exit 4), then writes the merged cell', async () => {
  const { d, dir } = await runFolder();
  fs.writeFileSync(path.join(dir, 'picks.json'), JSON.stringify({ 'beef stew': ['easy beef stew'] }));
  const picks = 'projects/keyword-research/r1/picks.json';
  const first = await capture(() => keywords({ args: ['related-notion', picks], flags: {}, cwd: d }));
  assert.equal(first.code, 5);
  assert.deepEqual(Object.keys(first.json.format.columns), ['Focus Keyword', 'Note', 'Related Keywords']);
  fs.writeFileSync(path.join(dir, 'notion-found-related.json'), JSON.stringify({
    columns: { 'Focus Keyword': 'title', Note: 'text', 'Related Keywords': 'text' },
    rows: { 'beef stew': { page: 'p9', 'Related Keywords': 'slow cooker beef stew', Note: '' } },
  }));
  const found = { found: first.json.foundFile };
  const choose = await capture(() => keywords({ args: ['related-notion', picks], flags: found, cwd: d }));
  assert.equal(choose.code, 4);
  assert.equal(choose.json.step, 'choose');
  assert.deepEqual(choose.json.writes, []);
  const add = await capture(() => keywords({ args: ['related-notion', picks, 'add'], flags: found, cwd: d }));
  assert.equal(add.code, 0);
  assert.deepEqual(add.json.writes, [{ keyword: 'beef stew', action: 'update', page: 'p9', set: { 'Related Keywords': 'slow cooker beef stew, easy beef stew' } }]);
});

test('keywords lookup without a token: the agent reads the row itself (exit 5); no table saved is a plain error', async () => {
  const { d } = await runFolder();
  const r = await capture(() => keywords({ args: ['lookup', 'beef', 'stew'], flags: {}, cwd: d }));
  assert.equal(r.code, 5);
  assert.equal(r.json.keyword, 'beef stew');
  assert.ok(r.json.read.includes('Related Keywords'));
  fs.writeFileSync(path.join(d, '.env'), '');
  await assert.rejects(() => keywords({ args: ['lookup', 'beef stew'], flags: {}, cwd: d }), /cirg:notion -- table/);
});
