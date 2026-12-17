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

test('doctor: with no job chosen (an older install), a missing Buffer entry does not turn the doctor NOT READY', async () => {
  const d = tmp();
  fs.mkdirSync(path.join(d, '.claude', 'skills', 'cirg-setup'), { recursive: true });
  fs.writeFileSync(path.join(d, '.claude', 'skills', 'cirg-setup', 'SKILL.md'), 'x');
  installAgentFiles(d, ['claude']);
  fs.writeFileSync(path.join(d, '.gitignore'), '.env\n');
  writeConfig(d, { agents: ['claude'] }); // no "skills": nothing chosen, so every skill counts
  const posts = async () => (await doctor({ cwd: d, offline: true, env: {}, latest: null })).skills.find((s) => s.skill === POSTS);
  const none = await posts();
  assert.equal(none.chosen, true);
  assert.equal(none.ready, true);
  assert.deepEqual(none.issues, []);
  // The job chosen: the same folder is NOT READY with the one fix.
  writeConfig(d, { skills: [POSTS] });
  const chosen = await posts();
  assert.equal(chosen.ready, false);
  assert.match(chosen.issues[0].fix, /cirg:mcp -- buffer/);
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

// "Post it?" after approval (#128): the three content skills each say when to ask and which outputs to name, and the rules
// they share (readiness, the question, the hand-over) are once in cirg-schedule-posts/references/handover.md.
const lfText = (s) => s.replace(/\r\n/g, '\n');
const section = (text, heading) => {
  const start = text.indexOf(heading);
  assert.ok(start >= 0, `${heading} is there`);
  const rest = text.slice(start + heading.length);
  const next = rest.search(/\n## /);
  return heading + (next < 0 ? rest : rest.slice(0, next));
};
const HANDOVER = 'references/handover.md';
const POST_IT = [
  { skill: 'cirg-create-full-videos', heading: '## Step 8. Offer posting', both: 'the full video', other: [/the reel/, /the story/, /Pinterest/] },
  { skill: 'cirg-create-short-videos', heading: '## Step 10. Offer posting', both: 'the reel and the story', other: [] },
  { skill: 'cirg-image-edit', heading: '## Step 6. Offer posting', both: 'the Pinterest pin and the Instagram post', other: [/Facebook cover/, /TikTok cover/, /blog featured/i, /ingredient image/i, /Pinterest hidden/i, /Instagram story/i] },
];

for (const p of POST_IT) {
  test(`${p.skill} offers posting once, after approval, naming its outputs and following the shared hand-over rules`, async () => {
    const d = tmp();
    await capture(() => init({ flags: { agent: 'claude', 'no-install': true }, cwd: d }));
    for (const dir of ['.agents/skills', '.claude/skills']) {
      const installed = lfText(read(d, `${dir}/${p.skill}/SKILL.md`));
      assert.equal(installed, lfText(fs.readFileSync(new URL(`../skills/${p.skill}/SKILL.md`, import.meta.url), 'utf8')), `${dir} copy matches skills/`);
    }
    const text = lfText(fs.readFileSync(new URL(`../skills/${p.skill}/SKILL.md`, import.meta.url), 'utf8'));
    const step = section(text, p.heading);
    assert.ok(text.indexOf(p.heading) > text.indexOf('Happy with'), 'it comes after the final approval');
    assert.match(step, /once per run/i);
    assert.match(step, /cirg-schedule-posts/);
    assert.ok(step.includes(HANDOVER), 'points at the shared rules instead of copying them');
    assert.ok(step.includes(p.both), 'names the outputs of the run');
    assert.match(step, /recipe/);
    assert.match(step, /version|`v-N`/);
    for (const copied of [/Post these to social media\?/, /"Not now"/, /npm run cirg:doctor/]) assert.doesNotMatch(step, copied, 'the shared rules are not copied into the skill');
    for (const o of p.other) assert.doesNotMatch(step, o, 'images that are not posted are not mentioned');
    assert.doesNotMatch(text, /never upload anything\./, 'the intro no longer contradicts posting');
  });
}

test('the hand-over reference holds the readiness check, the question and the hand-over once', () => {
  const text = lfText(fs.readFileSync(new URL(`../skills/cirg-schedule-posts/${HANDOVER}`, import.meta.url), 'utf8'));
  assert.match(text, /Post these to social media\?/);
  assert.match(text, /"Yes, make the drafts"/);
  assert.match(text, /"Not now"/);
  assert.match(text, /once per run/i);
  assert.match(text, /npm run cirg:doctor -- --json/);
  assert.match(text, /`ready` is true/, 'asks only when the posts job is READY');
  assert.match(text, /no question and say nothing/i, 'and nothing at all when it is not');
  assert.match(text, /"only the reel"/, 'the editor can narrow it');
  assert.match(text, /Posting section/);
  assert.match(text, /recipe/);
  assert.match(text, /version/);
  const skill = lfText(fs.readFileSync(new URL('../skills/cirg-schedule-posts/SKILL.md', import.meta.url), 'utf8'));
  assert.ok(skill.includes(HANDOVER), 'the posts skill lists the file');
  assert.match(skill, /## Posting\n\nIf the sign-in has not been confirmed in this conversation, do Step 1 first/, 'a hand-over starts with the sign-in when it is not confirmed');
});

test('the output READMEs of the skills that offer posting no longer say nothing is uploaded', () => {
  for (const s of ['cirg-create-short-videos', 'cirg-image-edit', 'cirg-create-full-videos']) {
    const text = lfText(fs.readFileSync(new URL(`../skills/${s}/output-README.md`, import.meta.url), 'utf8'));
    assert.doesNotMatch(text, /nothing is uploaded/i, s);
    assert.match(text, /never changed/, s);
    assert.match(text, /Buffer/, `${s} says where the posting goes`);
    assert.match(text, /until you say yes/, `${s} says nothing is posted before the editor's yes`);
  }
});

test('the posts skill no longer says only the reel is posted, and explains the full video test', () => {
  const skill = lfText(fs.readFileSync(new URL('../skills/cirg-schedule-posts/SKILL.md', import.meta.url), 'utf8'));
  assert.doesNotMatch(skill, /Today the reel goes to Instagram/);
  assert.match(skill, /references\/full-video\.md/);
  const ref = lfText(fs.readFileSync(new URL('../skills/cirg-schedule-posts/references/full-video.md', import.meta.url), 'utf8'));
  for (const w of [/unlisted/, /YouTube Studio/, /title and (the )?description/, /--via=youtube-studio/, /youtube-full/]) assert.match(ref, w);
});

test('short videos: the summary leaves post captions and covers to the posts skill', () => {
  const text = lfText(fs.readFileSync(new URL('../skills/cirg-create-short-videos/SKILL.md', import.meta.url), 'utf8'));
  const summary = section(text, '## Step 8. Summary');
  assert.doesNotMatch(summary, /Caption for posting/);
  assert.doesNotMatch(summary, /\*\*Cover\*\*/);
  assert.match(text, /captions for posting are written by `cirg-schedule-posts`/);
});

test('keyword research, recipe draft and setup do not ask "Post these to social media?"', () => {
  for (const s of ['cirg-keyword-research', 'cirg-create-recipe-draft', 'cirg-setup']) {
    assert.doesNotMatch(fs.readFileSync(new URL(`../skills/${s}/SKILL.md`, import.meta.url), 'utf8'), /Post these to social media/, s);
  }
});
