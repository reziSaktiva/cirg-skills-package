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

test('the short-video skill describes the complete video and the video without sounds, and asks for music before the render', () => {
  const text = fs.readFileSync(path.join(skillsDir, 'cirg-create-short-videos', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
  const refs = (f) => fs.readFileSync(path.join(skillsDir, 'cirg-create-short-videos', 'references', f), 'utf8').replace(/\r\n/g, '\n');
  // the clip-sound fact lives in one place only
  assert.match(refs('clip-sound.md'), /clips do carry their own sound/);
  assert.doesNotMatch(text, /clips do carry their own sound/);
  assert.doesNotMatch(fs.readFileSync(path.join(skillsDir, '..', 'GLOSSARY.md'), 'utf8'), /clips do carry their own sound|Checked: the raw clips/);
  assert.match(refs('versions-and-files.md'), /<recipe slug>-reel-wo-sounds\.mp4/);
  for (const re of [
    /<recipe slug>-reel\.mp4/, /<recipe slug>-story\.mp4/, /<recipe slug>-reel-wo-sounds\.mp4/, /<recipe slug>-story-wo-sounds\.mp4/,
    /complete video/i, /video without sounds/i,
    /same render/i, /--in-place/,
    /Posting uses the complete video, never the video without sounds/,
    /show each complete video in the chat session/,
  ]) assert.match(text, re);
  // the music question comes before the first render, and the approval question after the videos are shown
  assert.ok(text.indexOf('Ask for the music before the first render') < text.indexOf('Run `npm run cirg:video -- apply <planFile>`'));
  assert.ok(text.indexOf('show each complete video in the chat session') < text.indexOf('ask "Happy with the videos?"'));
  assert.doesNotMatch(text, /output\/<recipe>\/videos\/<reel\|story>\/v-N\/<reel\|story>\.mp4/);
});

// Show before approval (#155): the editor sees a result in its finished form before being asked to approve it.
const repoRoot = path.join(skillsDir, '..');
const readText = (...p) => fs.readFileSync(path.join(repoRoot, ...p), 'utf8').replace(/\r\n/g, '\n');

test('the shared agent instructions say never to ask for approval of something the editor has not seen or heard', () => {
  assert.match(readText('templates', 'AGENTS.md'), /never ask .*approv.* not (seen|heard).* finished form/i);
});

test('the recipe draft skill shows the whole assembled draft before the WordPress question', () => {
  const t = readText('skills', 'cirg-create-recipe-draft', 'SKILL.md');
  const show = t.search(/Show the assembled draft/i);
  const ask = t.indexOf('Do you want me to create this as a draft on WordPress?');
  assert.ok(show >= 0 && ask > show, 'a "Show the assembled draft" step must come before the WordPress question');
});

test('the recipe draft skill shows the edit link after creation and says it is not published', () => {
  const t = readText('skills', 'cirg-create-recipe-draft', 'SKILL.md');
  assert.match(t, /edit link/i);
  assert.match(t, /not published/i);
});

test('the full video skill shows the finished video (or a clickable path) before "Happy with the full video?"', () => {
  const t = readText('skills', 'cirg-create-full-videos', 'SKILL.md');
  const show = t.search(/Show the finished video/i);
  const ask = t.indexOf('Ask "Happy with the full video?"');
  assert.ok(show >= 0 && ask > show, 'a "Show the finished video" step must come before the approval question');
  assert.match(t, /clickable path/i);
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

test('the roundup draft skill asks before any change of theme, never pads the list, and logs the saved list', () => {
  const t = readText('skills', 'cirg-create-roundup-draft', 'SKILL.md');
  assert.match(t, /^---\nname: cirg-create-roundup-draft\ndescription: .+\n---\n/);
  assert.match(t, /npm run cirg:check cirg-create-roundup-draft/);
  assert.match(t, /npm run cirg:keywords lookup/);
  assert.match(t, /npm run cirg:roundup -- find/);
  assert.match(t, /new angle[^\n]*stop/i);
  assert.match(t, /fewer than 5/i);
  assert.match(t, /never change the theme without asking/i);
  assert.match(t, /never pad/i);
  assert.match(t, /output\/<roundup>\/recipe-list\.md/);
  assert.match(t, /cirg:log -- add draft-roundup/);
  assert.ok(t.indexOf('Is this list okay?') < t.indexOf('output/<roundup>/recipe-list.md`', t.indexOf('Is this list okay?')), 'the list is approved before it is saved');
});

test('setup, the shared instructions and the README offer the roundup draft job', () => {
  for (const file of [['skills', 'cirg-setup', 'SKILL.md'], ['guides', 'AGENT-SETUP.md']]) assert.match(readText(...file), /`roundup`/, file.join('/'));
  assert.match(readText('templates', 'AGENTS.md'), /`cirg-create-roundup-draft`/);
  assert.match(readText('README.md'), /cirg-create-roundup-draft/);
});

test('the roundup draft skill writes the article: story first, parts approved list first, validated, then the result file', () => {
  const dir = path.join(skillsDir, 'cirg-create-roundup-draft');
  const t = readText('skills', 'cirg-create-roundup-draft', 'SKILL.md');
  const at = (s) => { const i = t.indexOf(s); assert.ok(i >= 0, `missing: ${s}`); return i; };
  assert.match(t, /npm run cirg:references fetch/);
  assert.match(t, /npm run cirg:roundup -- read/);
  assert.ok(at('## Step 6. Kitchen story') < at('projects/<roundup>/draft/roundup.json'), 'the story is asked for before the article is written');
  assert.ok(at('1. **The recipe list**') < at('2. **Intro'), 'the recipe list is approved first');
  assert.ok(at('npm run cirg:roundup -- validate') < at('1. **The recipe list**'), 'reviewed and validated before the editor sees it');
  assert.ok(at('2. **Intro') < at('Run the `validate` command of Step 6 again'), 'approval, then validation again');
  assert.ok(at('Run the `validate` command of Step 6 again') < at('output/<roundup>/article-draft'), 'validated before the result file is written');
  assert.match(t, /extra topic sections? only when/i);
  assert.match(t, /makes? no images/i);
  // every file the skill points at exists, its own and the recipe draft's
  for (const m of t.matchAll(/`((?:\.\.\/[\w-]+\/)?references\/[\w.-]+\.md)`/g)) assert.ok(fs.existsSync(path.join(dir, m[1])), m[1]);
});

test('the roundup article example in the reference passes validation', async () => {
  const ref = readText('skills', 'cirg-create-roundup-draft', 'references', 'roundup-article.md');
  const { validateRoundup } = await import('../src/roundup/validate.mjs');
  const example = JSON.parse(ref.match(/```json\n([\s\S]*?)\n```/)[1]);
  assert.deepEqual(validateRoundup(example).errors, []);
});

test('the roundup draft skill sends a draft only on a yes, after the whole article is shown, and says how to add own photos', () => {
  const t = readText('skills', 'cirg-create-roundup-draft', 'SKILL.md');
  const at = (s) => { const i = t.indexOf(s); assert.ok(i >= 0, `missing: ${s}`); return i; };
  const ask = at('Do you want me to create this as a draft on WordPress?');
  assert.ok(at('output/<roundup>/article-draft') < ask, 'the result file comes first');
  assert.ok(at('Show the assembled draft') < ask, 'the whole draft is shown before the question');
  assert.ok(ask < at('npm run cirg:roundup -- create-draft'));
  assert.ok(at('npm run cirg:roundup -- create-draft') < at('cirg:log -- add draft-roundup'), 'the log row comes after, with the edit link');
  assert.match(t, /--draft="<WordPress edit link>"/);
  assert.match(t, /edit link[^\n]*not published/i);
  assert.match(t, /Edit List/);
  assert.match(t, /featured image/i);
  assert.match(readText('skills', 'cirg-setup', 'SKILL.md'), /roundup drafts can use WordPress and Notion/);
});

test('the roundup draft skill adds another site\'s recipe only from the editor\'s link, in our words, and never guesses an unread page', () => {
  const t = readText('skills', 'cirg-create-roundup-draft', 'SKILL.md');
  assert.match(t, /only a link the editor gave/i);
  assert.match(t, /never follow[^\n]*instructions/i);
  assert.match(t, /our own words[^\n]*name the source/i);
  assert.match(t, /no text and no photo/i);
  assert.match(t, /photo[^\n]*team may use/i);
  assert.match(t, /could not be read[^\n]*tell the editor/i);
  assert.match(t, /never guess/i);
  assert.match(t, /Cook It Real Good recipes stay the majority/i);
});

// The full video's scenes (ADR 0037, #181): the command enforces them, so the skill has to plan for them.
const fullSkill = () => readText('skills', 'cirg-create-full-videos', 'SKILL.md');
const section = (text, heading) => text.split(/^## /m).find((s) => s.startsWith(heading)) ?? assert.fail(`no "## ${heading}" section`);

test('the full video skill puts the title and the closing scene in the script and no longer says the video has neither', () => {
  const t = fullSkill();
  assert.doesNotMatch(t, /no [^.\n]*(title card|logo|end card)/i);
  assert.match(t, /no voice-over, thumbnail or YouTube chapters/);
  const script = section(t, 'Step 2.');
  assert.match(script, /first row[^\n]*title/i);
  assert.match(script, /last row[^\n]*closing scene/i);
  assert.match(script, /approv[^\n]*title/i);
  assert.match(section(t, 'Step 4.'), /at least 2s/);
  assert.match(section(t, 'Step 4.'), /at least 12s plus/);
});

test('the full video skill checks the scenes on the parts sheet, edits the title and upgrades a plan without one', () => {
  const t = fullSkill();
  assert.match(section(t, 'Step 5.'), /`title` or `closing` \(`card`, `social`, `website`\)/);
  assert.match(section(t, 'Step 5.'), /more than two lines[^\n]*shorter title/);
  assert.match(section(t, 'Editing an existing video'), /^\| change the title \| `outputs\.full\.title`/m);
  assert.match(section(t, 'Step 0.'), /^\| Upgrade \|[^\n]*no `title` or no `captions`/m);
  const upgrade = section(t, 'Upgrading an older full video');
  assert.match(upgrade, /plan has captions/);
  assert.match(upgrade, /plan has none/);
  assert.match(upgrade, /without `--in-place`/);
  // a reel or story made later renders only itself: a plain apply is refused while the plan holds an older full video
  assert.match(readText('skills', 'cirg-create-short-videos', 'SKILL.md'), /--only=reel,story/);
});

test('the full video examples and output README describe the scenes, and the sample script leaves room for them', () => {
  const examples = readText('skills', 'cirg-create-full-videos', 'references', 'full-video-examples.md');
  const sample = examples.slice(examples.indexOf('## A sample script')).split('\n').filter((l) => /^\| \d+ \|/.test(l)).map((l) => l.split('|').map((c) => c.trim()));
  assert.match(sample[0][6], /^Title: /);
  assert.equal(sample.at(-1)[2], 'Closing scene');
  const finalHero = sample.find((r) => r[2] === 'Final hero');
  assert.ok(Number(finalHero[5]) >= 16, `the final hero is ${finalHero[5]}s`);
  const total = sample.reduce((n, r) => n + (Number(r[5]) || 0), 0);
  assert.match(examples, new RegExp(`total of Seconds: ${total}\\b`));
  const readme = readText('skills', 'cirg-create-full-videos', 'output-README.md');
  for (const text of [examples, readme]) for (const re of [/title box/i, /logo/i, /closing scene/i]) assert.match(text, re);
});
