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
