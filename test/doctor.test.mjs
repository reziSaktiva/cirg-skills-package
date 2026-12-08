import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { doctor, format } from '../src/commands/doctor.mjs';
import { installAgentFiles, writeManaged } from '../src/agent-files.mjs';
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
  const env = { NOTION_TOKEN: 't', NOTION_KEYWORDS_DB: 'd', DATAFORSEO_LOGIN: 'l', DATAFORSEO_PASSWORD: 'p', WP_USER: 'u', WP_APP_PASSWORD: 'a' };
  const r = await doctor({ cwd: d, offline: true, env });
  assert.deepEqual(r.project, []);
  const bad = r.skills.filter((s) => !s.ready).map((s) => s.skill);
  assert.deepEqual(bad.filter((s) => s !== 'cirg-image-edit' && s !== 'cirg-video-edit'), []);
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
