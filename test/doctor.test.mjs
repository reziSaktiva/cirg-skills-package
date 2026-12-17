import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { doctor, format } from '../src/commands/doctor.mjs';
import { installAgentFiles, writeManaged } from '../src/agent-files.mjs';
import init from '../src/commands/init.mjs';
import { WP_URL, SERVICES } from '../src/services.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));

test('empty folder: NOT READY, project problems named once, no secret values', async () => {
  const r = await doctor({ cwd: tmp(), offline: true, env: { NOTION_TOKEN: 'sekret-value' } });
  assert.equal(r.ready, false);
  assert.ok(r.project.some((p) => /AGENTS\.md/.test(p.what)));
  assert.ok(!JSON.stringify(r).includes('sekret-value'));
  assert.match(format(r), /NOT READY/);
});

test('ready when project files and credentials are in place (offline)', async () => {
  const d = tmp();
  fs.mkdirSync(path.join(d, '.claude/skills/cirg-setup'), { recursive: true });
  fs.writeFileSync(path.join(d, '.claude/skills/cirg-setup/SKILL.md'), 'x');
  installAgentFiles(d, ['claude']);
  fs.writeFileSync(path.join(d, '.gitignore'), '.env\n');
  fs.mkdirSync(path.join(d, 'reference/articles'), { recursive: true });
  fs.writeFileSync(path.join(d, 'reference/articles/a.md'), 'x');
  fs.writeFileSync(path.join(d, 'reference/tags.md'), 'x');
  const env = { NOTION_TOKEN: 't', NOTION_KEYWORDS_DB: 'd', AHREFS_MCP_KEY: 'k', WP_USER: 'u', WP_APP_PASSWORD: 'a', ELEVENLABS_API_KEY: 'sekret-voice-key', ELEVENLABS_VOICE_ID: 'v' };
  const r = await doctor({ cwd: d, offline: true, env });
  assert.deepEqual(r.project, []);
  const bad = r.skills.filter((s) => !s.ready).map((s) => s.skill);
  // Posts is READY only with Buffer's server in the agent's MCP file (test/buffer-mcp.test.mjs).
  assert.deepEqual(bad.filter((s) => s !== 'cirg-image-edit' && s !== 'cirg-create-short-videos' && s !== 'cirg-schedule-posts'), []);
  const videos = (e) => doctor({ cwd: d, offline: true, env: e }).then((x) => x.skills.find((s) => s.skill === 'cirg-create-short-videos'));
  assert.ok(!(await videos(env)).issues.some((i) => /ElevenLabs/.test(i.what)), 'the video skill has no ElevenLabs issue with both keys');
  const { ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID, ...without } = env;
  const v = await videos(without);
  assert.ok(v.issues.some((i) => /ElevenLabs.*ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID/.test(i.what) && /connect elevenlabs/.test(i.fix)));
  assert.equal(v.ready, false);
  assert.ok(!JSON.stringify(v).includes('sekret-voice-key'), 'never prints a value');
});

test('old Node is flagged', async () => {
  const r = await doctor({ cwd: tmp(), offline: true, env: {}, nodeVersion: '18.0.0' });
  assert.ok(r.project.some((p) => /Node 18/.test(p.what)));
});

test('agent files: created, kept around user content, refreshed without duplicating', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'CLAUDE.md'), '# My own notes\n');
  installAgentFiles(d, ['claude', 'cursor', 'gemini']);
  const claude = fs.readFileSync(path.join(d, 'CLAUDE.md'), 'utf8');
  assert.match(claude, /^# My own notes/);
  assert.match(claude, /@AGENTS\.md/);
  assert.match(fs.readFileSync(path.join(d, '.cursor/rules/cirg.mdc'), 'utf8'), /alwaysApply: true/);
  installAgentFiles(d, ['claude']);
  assert.equal(fs.readFileSync(path.join(d, 'CLAUDE.md'), 'utf8').split('cirg:begin').length, 2);
  assert.match(fs.readFileSync(path.join(d, 'AGENTS.md'), 'utf8'), /Never read, print, open/);
  assert.equal(writeManaged(path.join(d, 'CLAUDE.md'), '@AGENTS.md'), 'unchanged');
});

test('the WordPress site is fixed and not asked for', () => {
  assert.equal(WP_URL, 'https://wp.cookitrealgood.com');
  assert.ok(!SERVICES.wp.fields.some((f) => f.key === 'WP_URL'));
});

test('a lost end marker never deletes the user text below the block', () => {
  const d = tmp();
  const f = path.join(d, 'CLAUDE.md');
  fs.writeFileSync(f, '<!-- cirg:begin -->\n@AGENTS.md\n\nMy notes\n');
  writeManaged(f, '@AGENTS.md');
  writeManaged(f, '@AGENTS.md');
  const t = fs.readFileSync(f, 'utf8');
  assert.match(t, /My notes/);
  assert.equal(t.split('cirg:begin').length, 2);
  assert.equal(t.split('cirg:end').length, 2);
});

test('an existing Cursor rule without front matter gets always-on front matter', () => {
  const d = tmp();
  fs.mkdirSync(path.join(d, '.cursor/rules'), { recursive: true });
  fs.writeFileSync(path.join(d, '.cursor/rules/cirg.mdc'), 'my rule\n');
  installAgentFiles(d, ['cursor']);
  const t = fs.readFileSync(path.join(d, '.cursor/rules/cirg.mdc'), 'utf8');
  assert.match(t, /^---\n[\s\S]*alwaysApply: true/);
  assert.match(t, /my rule/);
});

test('init refuses to run inside the package itself and changes nothing there', async () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const err = console.error;
  console.error = () => {};
  try { assert.equal(await init({ flags: { agent: 'codex', 'no-install': true }, cwd: root }), 1); } finally { console.error = err; }
  assert.ok(!fs.existsSync(path.join(root, '.codex')));
  assert.ok(!fs.existsSync(path.join(root, '.agents/skills/cirg-setup')));
});

test('init --agent writes AGENTS.md and only the chosen pointer files, and keeps user content on re-run', async () => {
  const d = tmp();
  fs.mkdirSync(path.join(d, '.claude'));
  fs.writeFileSync(path.join(d, 'GEMINI.md'), '# mine\n');
  const log = console.log;
  console.log = () => {};
  try {
    assert.equal(await init({ flags: { agent: 'cursor,gemini', 'no-install': true }, cwd: d }), 0);
    assert.equal(await init({ flags: { agent: 'cursor,gemini', 'no-install': true }, cwd: d }), 0);
  } finally { console.log = log; }
  assert.ok(fs.existsSync(path.join(d, 'AGENTS.md')));
  assert.ok(fs.existsSync(path.join(d, '.cursor/rules/cirg.mdc')));
  assert.ok(fs.existsSync(path.join(d, '.cursor/mcp.json')), 'cursor chosen: Ahrefs MCP added');
  assert.ok(!fs.existsSync(path.join(d, '.mcp.json')), 'claude not chosen: no .mcp.json');
  assert.ok(!fs.existsSync(path.join(d, 'CLAUDE.md')), 'not chosen, so no CLAUDE.md even though .claude exists');
  const g = fs.readFileSync(path.join(d, 'GEMINI.md'), 'utf8');
  assert.match(g, /^# mine/);
  assert.equal(g.split('cirg:begin').length, 2);
});
