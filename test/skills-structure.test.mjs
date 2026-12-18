// The skill texts are what the agents read, so a glued heading or a cut-off table row is a bug (#121: a merge once
// left "...in your brow## Posting" in the posts skill). Reads every SKILL.md and reference under skills/.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const skillsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'skills');

const markdown = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return e.name === 'assets' || e.name === 'node_modules' ? [] : markdown(p);
  return e.name.endsWith('.md') ? [p] : [];
});

/** The lines outside code fences, so a "#" in an example is not read as a heading. */
function proseLines(file) {
  let fenced = false;
  return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n').flatMap((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) { fenced = !fenced; return []; }
    return fenced ? [] : [{ line, n: i + 1 }];
  });
}

test('every skill heading starts its own line (none is glued onto the end of a sentence or a table row)', () => {
  for (const file of markdown(skillsDir)) {
    for (const { line, n } of proseLines(file)) {
      assert.doesNotMatch(line, /[^\s#|`(]#{2,6} [A-Z]/, `${path.relative(skillsDir, file)}:${n} has a heading in the middle of a line`);
    }
  }
});

test('every table row in the skill texts is whole: it starts and ends with a bar', () => {
  for (const file of markdown(skillsDir)) {
    for (const { line, n } of proseLines(file)) {
      if (line.startsWith('|')) assert.match(line, /\|\s*$/, `${path.relative(skillsDir, file)}:${n} is a table row that stops before its last bar`);
    }
  }
});

test('the posts skill has its Posting heading, on a line of its own, after the failure table', () => {
  const text = fs.readFileSync(path.join(skillsDir, 'cirg-schedule-posts', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
  assert.match(text, /^## Posting$/m);
  assert.ok(text.indexOf('\n## Posting\n') > text.indexOf('## When it fails'));
  for (const row of ['The account is not the team\'s', 'You cannot reach any account', 'A later upload says the permission is missing']) assert.ok(text.includes(`| ${row}`), row);
});

test('the assistant skill is read-only and says so, and names the limits editors meet', () => {
  const dir = path.join(skillsDir, 'cirg-assistant');
  const text = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
  assert.match(text, /^---\nname: cirg-assistant\ndescription: .+\n---\n/);
  assert.match(text, /read-only/i);
  assert.match(text, /never writes a log row/i);
  assert.match(text, /only when (the editor )?asks/i);
  assert.match(text, /Claude Code, Codex (and|or) Cursor/);
  assert.match(text, /npm run cirg:assistant -- progress/);
  for (const forbidden of ['create_post', 'edit_post', 'delete_post']) assert.match(text, new RegExp(`never[^\\n]*${forbidden}`, 'i'));
  // every reference the skill points at exists
  for (const m of text.matchAll(/references\/[\w.-]+\.md/g)) assert.ok(fs.existsSync(path.join(dir, m[0])), m[0]);
});

test('cirg-assistant explains the Buffer insights flow and its limits', () => {
  const text = fs.readFileSync(path.join(skillsDir, 'cirg-assistant', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
  for (const re of [/assistant -- insights --found=projects\/insights\/insights-found\.json/, /last 30 days against the 30 days before/, /too few views to judge/, /output\/insights\/<date>-<topic>\.md/, /get_aggregated_post_metrics/, /Claude Code, Codex or Cursor/]) assert.match(text, re);
});

test('cirg-assistant allows only the named read tools and never names a write tool outside a "never" sentence', () => {
  const text = fs.readFileSync(path.join(skillsDir, 'cirg-assistant', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
  const buffer = ['get_account', 'list_channels', 'get_channel', 'list_posts', 'get_post', 'get_aggregated_post_metrics', 'list_assets', 'list_ideas', 'list_idea_groups', 'list_tags', 'get_tag', 'list_post_templates', 'get_post_template'];
  assert.match(text, new RegExp(`only these Buffer tools may be called: ${buffer.join(', ')}`, 'i'));
  assert.match(text, /only these WordPress abilities may be called: yoast-seo\/get-post-seo-data, yoast-seo\/get-post-scores/i);
  for (const line of text.split('\n')) {
    const writes = line.match(/\b(create|edit|delete|update|upload)_[a-z_]+/g);
    if (writes) assert.match(line, /\bnever\b/i, `a write tool is named outside a "never" sentence: ${line}`);
  }
});

test('the setup guide and the setup skill add a sign-in and key step after the jobs are chosen', () => {
  const root = path.join(skillsDir, '..');
  const guide = fs.readFileSync(path.join(root, 'guides', 'AGENT-SETUP.md'), 'utf8').replace(/\r\n/g, '\n');
  const skill = fs.readFileSync(path.join(skillsDir, 'cirg-setup', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
  for (const [name, text] of [['AGENT-SETUP.md', guide], ['cirg-setup', skill]]) {
    assert.match(text, /one service at a time/i, `${name}: one at a time`);
    assert.match(text, /re-?check/i, `${name}: re-check after each`);
    assert.match(text, /MCP menu/i, `${name}: MCP sign-in is done in the agent's MCP menu`);
    assert.match(text, /only (?:the )?services? the chosen jobs use|not offer[^\n]*(?:no chosen job|chosen jobs)/i, `${name}: only chosen jobs' services`);
    assert.match(text, /cirg:check/, `${name}: runs the readiness check per chosen job`);
    assert.match(text, /Claude Code, Codex or Cursor[^\n]*(?:can post|can use Buffer)|(?:can post|can use Buffer)[^\n]*Claude Code, Codex or Cursor/i, `${name}: names the tools that can post`);
  }
  assert.match(guide, /^## Step 5\. Sign in and add keys/m);
});
