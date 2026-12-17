// `cirg posts schedule`, `list` and the double-post warning (#127). Drives the public command in a temporary work folder.
// Buffer is never called: the agent edits Buffer, the CLI prints the exact change and keeps the records (ADR 0027, 0030).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import posts from '../src/commands/posts.mjs';
import { RECIPE, capture, reelFolder, writeVideoVersion, writeFound, writeCaptions, foundOf, readJson, FOUND_REL } from './posts-fixtures.mjs';

const NOW = new Date('2026-12-17T12:00:00Z');
const run = (d, args, flags = {}, extra = {}) => capture(() => posts({ args, flags, cwd: d, now: NOW, ...extra }));
const sub = (d, name, flags = {}, extra = {}) => run(d, [name, RECIPE], flags, extra);
const recordFile = (d, out = 'reel', v = 1, kind = 'videos') => path.join(d, 'output', RECIPE, kind, out, `v-${v}`, 'buffer.json');

/** A draft the agent already created and recorded (the way the agent does it: through `record`). */
const draft = (d, postId, { target = 'instagram-reel', channel = 'instagram-1', version = 1, status = 'draft' } = {}) =>
  run(d, ['record', RECIPE], { target, 'post-id': postId, channel, version: String(version), status });

/** A work folder with a reel version 1 and two recorded drafts (Instagram and TikTok channels are only names in the record). */
async function withDrafts() {
  const d = await reelFolder();
  await draft(d, 'post-111');
  return d;
}

test('schedule: with no time it prints the queue change for the named post, and never "share now"', async () => {
  const d = await withDrafts();
  const r = await sub(d, 'schedule', { posts: 'post-111' });
  assert.equal(r.code, 0);
  assert.equal(r.json.step, 'schedule');
  assert.equal(r.json.when, 'queue');
  assert.equal(r.json.changes.length, 1);
  const [c] = r.json.changes;
  assert.equal(c.postId, 'post-111');
  assert.equal(c.channelId, 'instagram-1');
  assert.equal(c.target, 'instagram-reel');
  assert.deepEqual(c.editPost, { postId: 'post-111', mode: 'addToQueue' });
  assert.match(c.when, /queue/i);
  assert.doesNotMatch(r.printed, /shareNow|shareNext/);
  assert.equal(readJson(recordFile(d)).posts[0].status, 'draft', 'printing the change records nothing');
});

test('schedule: only the posts the editor named, across outputs and versions; the others stay drafts', async () => {
  const d = await withDrafts();
  await draft(d, 'post-222', { target: 'instagram-reel', channel: 'instagram-2' });
  await writeVideoVersion(d, 'reel', 2);
  await draft(d, 'post-333', { version: 2 });
  const r = await sub(d, 'schedule', { posts: 'post-222, post-333' });
  assert.equal(r.code, 0);
  assert.deepEqual(r.json.changes.map((c) => [c.postId, c.version]), [['post-222', 'v-1'], ['post-333', 'v-2']]);
  assert.doesNotMatch(r.printed, /post-111/);
});

test('schedule: refuses what it cannot schedule, with the reason, and prints nothing to do', async () => {
  const d = await withDrafts();
  await draft(d, 'post-sched', { status: 'scheduled' });
  await draft(d, 'post-sent', { status: 'sent' });
  await draft(d, 'post-err', { status: 'error' });
  await assert.rejects(() => sub(d, 'schedule', { posts: 'post-999' }), /post-999.*not recorded|no recorded post/i);
  await assert.rejects(() => sub(d, 'schedule', {}), /--posts/);
  await assert.rejects(() => sub(d, 'schedule', { posts: true }), /--posts/);
  const r = await sub(d, 'schedule', { posts: 'post-111,post-sched,post-sent,post-err' });
  assert.equal(r.code, 1);
  assert.deepEqual(r.json.changes, [], 'one refused post stops the whole run: nothing is printed to do');
  assert.deepEqual(r.json.refused.map((x) => x.postId), ['post-sched', 'post-sent', 'post-err']);
  assert.match(r.json.refused[0].reason, /already scheduled/i);
  assert.match(r.json.refused[1].reason, /already (been )?(sent|published)/i);
  assert.match(r.json.refused[2].reason, /error/i);
});

const at = async (d, when, found = foundOf(), extra = {}) => {
  const f = writeFound(d, found);
  return sub(d, 'schedule', { posts: 'post-111', at: when, found: f }, extra);
};

test('schedule: a named time is written in the Buffer account\'s time zone', async () => {
  const d = await withDrafts();
  const r = await at(d, '2026-12-20 17:00');
  assert.equal(r.code, 0);
  assert.equal(r.json.when, 'time');
  const [c] = r.json.changes;
  assert.deepEqual(c.editPost, { postId: 'post-111', mode: 'customScheduled', dueAt: '2026-12-20T17:00:00-05:00' });
  assert.equal(c.dueAt, '2026-12-20T17:00:00-05:00');
  assert.equal(c.channelName, 'Cook It Real Good instagram');
  assert.match(c.when, /Sunday 20 December 2026, 17:00/);
  assert.match(c.when, /America\/New_York/);
  assert.doesNotMatch(r.printed, /shareNow|shareNext|addToQueue/);
});

test('schedule: a time with its own offset is turned into the account\'s zone; summer time and other zones are right', async () => {
  const d = await withDrafts();
  assert.equal((await at(d, '2026-12-20T22:00:00Z')).json.changes[0].dueAt, '2026-12-20T17:00:00-05:00');
  assert.equal((await at(d, '2027-07-04T09:00')).json.changes[0].dueAt, '2027-07-04T09:00:00-04:00');
  const jakarta = foundOf(); jakarta.account.timezone = 'Asia/Jakarta';
  assert.equal((await at(d, '2026-12-20 17:00', jakarta)).json.changes[0].dueAt, '2026-12-20T17:00:00+07:00');
  assert.equal((await at(d, '2026-12-20T10:00:00+00:00', jakarta)).json.changes[0].dueAt, '2026-12-20T17:00:00+07:00');
});

test('schedule: a time needs the account\'s time zone: with no found file it asks the agent to read the account (exit 5)', async () => {
  const d = await withDrafts();
  const r = await sub(d, 'schedule', { posts: 'post-111', at: '2026-12-20 17:00' });
  assert.equal(r.code, 5);
  assert.equal(r.json.step, 'read');
  assert.equal(r.json.foundFile, `projects/${RECIPE}/posts/buffer-found.json`);
  assert.match(r.json.read.join(' '), /get_account/);
  assert.equal(fs.existsSync(path.join(d, FOUND_REL)), false);
});

test('schedule: a time in the past is refused, nothing is printed to do', async () => {
  const d = await withDrafts();
  // now is 2026-12-17 07:00 in New York
  await assert.rejects(() => at(d, '2026-12-17 06:59'), /already past|in the past/i);
  await assert.rejects(() => at(d, '2026-12-17T12:00:00Z'), /past/i);
  await assert.rejects(() => at(d, '2025-01-01 10:00'), /past/i);
  assert.equal((await at(d, '2026-12-17 07:01')).code, 0);
});

test('schedule: refuses a time it cannot read, a time that does not exist, and a found file with no time zone', async () => {
  const d = await withDrafts();
  await assert.rejects(() => at(d, 'tomorrow at 5pm'), /2026-12-20 17:00/);
  await assert.rejects(() => at(d, '2026-02-30 10:00'), /not a real date|2026-12-20 17:00/);
  await assert.rejects(() => at(d, '2027-03-14 02:30'), /does not exist|clocks/i);
  await assert.rejects(() => at(d, '2026-12-20 17:00', { channels: [] }), /time zone/i);
  const bad = foundOf(); bad.account.timezone = 'Mars/Olympus';
  await assert.rejects(() => at(d, '2026-12-20 17:00', bad), /Mars\/Olympus/);
  await assert.rejects(() => sub(d, 'schedule', { posts: 'post-111', at: true }), /--at/);
});

test('schedule --done: records the scheduled status and the time, and keeps what was recorded', async () => {
  const d = await reelFolder();
  await run(d, ['record', RECIPE], { target: 'instagram-reel', 'post-id': 'post-111', channel: 'instagram-1', file: 'reel-upload.mp4', notes: 'Made from the 3 GB master.' });
  const planned = await at(d, '2026-12-20 17:00');
  assert.match(planned.json.changes[0].done, /schedule air-fryer-garlic-bread --posts=post-111 --done --due=2026-12-20T17:00:00-05:00/);
  const r = await sub(d, 'schedule', { posts: 'post-111', done: true, due: '2026-12-20T17:00:00-05:00' });
  assert.equal(r.code, 0);
  assert.equal(r.json.step, 'scheduled');
  const [p] = readJson(recordFile(d)).posts;
  assert.equal(p.status, 'scheduled');
  assert.equal(p.scheduledAt, '2026-12-20T17:00:00-05:00');
  assert.equal(p.file, 'reel-upload.mp4');
  assert.equal(p.notes, 'Made from the 3 GB master.');
  assert.equal(p.postId, 'post-111');
});

test('schedule --done: a queued post is recorded with the time Buffer gave it, or with none', async () => {
  const d = await withDrafts();
  await draft(d, 'post-222', { channel: 'instagram-2' });
  const planned = await sub(d, 'schedule', { posts: 'post-111' });
  assert.match(planned.json.changes[0].done, /--done --due=<.*Buffer.*>/);
  await sub(d, 'schedule', { posts: 'post-111', done: true, due: '2026-12-18T09:30:00-05:00' });
  await sub(d, 'schedule', { posts: 'post-222', done: true });
  const posts_ = readJson(recordFile(d)).posts;
  assert.deepEqual(posts_.map((p) => [p.postId, p.status, p.scheduledAt]), [['post-111', 'scheduled', '2026-12-18T09:30:00-05:00'], ['post-222', 'scheduled', null]]);
  assert.match(posts_[1].notes, /queue/i);
});

test('schedule --done: refuses a post that is not a draft, a time without an offset, and --at', async () => {
  const d = await withDrafts();
  await draft(d, 'post-sent', { status: 'sent' });
  const r = await sub(d, 'schedule', { posts: 'post-sent', done: true });
  assert.equal(r.code, 1);
  assert.match(r.json.refused[0].reason, /already (been )?sent/i);
  assert.equal(readJson(recordFile(d)).posts[1].status, 'sent');
  await assert.rejects(() => sub(d, 'schedule', { posts: 'post-111', done: true, due: '2026-12-20 17:00' }), /--due/);
  await assert.rejects(() => sub(d, 'schedule', { posts: 'post-111', done: true, at: '2026-12-20 17:00' }), /--due/);
  assert.equal(readJson(recordFile(d)).posts[0].status, 'draft');
});

test('list: shows the recipe\'s posts and their status from the records, across versions', async () => {
  const d = await withDrafts();
  await writeVideoVersion(d, 'reel', 2);
  await draft(d, 'post-222', { version: 2, channel: 'instagram-1' });
  await sub(d, 'schedule', { posts: 'post-222', done: true, due: '2026-12-20T17:00:00-05:00' });
  const r = await sub(d, 'list');
  assert.equal(r.code, 0);
  assert.equal(r.json.step, 'list');
  assert.deepEqual(r.json.posts.map((p) => [p.postId, p.output, p.version, p.target, p.channelId, p.status, p.scheduledAt]), [
    ['post-111', 'reel', 'v-1', 'instagram-reel', 'instagram-1', 'draft', null],
    ['post-222', 'reel', 'v-2', 'instagram-reel', 'instagram-1', 'scheduled', '2026-12-20T17:00:00-05:00'],
  ]);
  assert.match(r.json.summary, /1 scheduled/);
  assert.match(r.json.summary, /1 draft/);
  const only = await sub(d, 'list', { status: 'scheduled' });
  assert.deepEqual(only.json.posts.map((p) => p.postId), ['post-222']);
  await assert.rejects(() => sub(d, 'list', { status: 'live' }), /--status/);
});

test('list: a recipe with nothing posted says so; a recipe that does not exist is an error', async () => {
  const d = await reelFolder();
  const r = await sub(d, 'list');
  assert.equal(r.code, 0);
  assert.deepEqual(r.json.posts, []);
  assert.match(r.json.summary, /nothing has been posted/i);
  await assert.rejects(() => run(d, ['list', 'no-such-recipe']), /no-such-recipe/);
  await assert.rejects(() => run(d, ['list']), /Usage/);
});

// Every reel network has its caption, so the Instagram Reel is the only target that can need the editor's yes.
const CAPTIONS = {
  'instagram-reel': { text: 'Crispy garlic bread in 8 minutes.' },
  tiktok: { text: 'Garlic bread that crunches.' },
  'youtube-short': { title: 'Crispy Air Fryer Garlic Bread', text: 'Golden, buttery garlic bread.' },
  'facebook-reel': { text: 'Garlic bread in 8 minutes.' },
};
const planFlags = (d) => ({ found: writeFound(d), captions: writeCaptions(d, CAPTIONS) });
const planIt = (d, extra = {}) => run(d, ['plan', RECIPE], { ...planFlags(d), ...extra });

test('posting a version again to a channel it already went to: warns, needs the editor\'s yes, creates nothing', async () => {
  const d = await withDrafts();
  const r = await planIt(d);
  assert.equal(r.code, 4);
  assert.equal(r.json.step, 'post');
  assert.ok(!r.json.posts.some((p) => p.target === 'instagram-reel'), 'the repeated post is held back until the editor says yes');
  assert.deepEqual(r.json.needsYes.map((n) => n.target), ['instagram-reel'], 'the other networks were never posted: no warning for them');
  assert.deepEqual(r.json.refused, []);
  const [w] = r.json.needsYes;
  assert.equal(w.target, 'instagram-reel');
  assert.equal(w.version, 'v-1');
  assert.equal(w.channelId, 'instagram-1');
  assert.deepEqual(w.earlier.map((e) => [e.postId, e.status]), [['post-111', 'draft']]);
  assert.match(w.warning, /Cook It Real Good instagram/);
  assert.match(w.warning, /v-1.*already|already.*v-1/);
  assert.match(w.warning, /again --again=instagram-reel|--again=instagram-reel/);
  assert.equal(readJson(recordFile(d)).posts.length, 1);
});

test('the editor\'s yes for a target (--again) lets the post through, and says what it repeats', async () => {
  const d = await withDrafts();
  const r = await planIt(d, { again: 'instagram-reel' });
  assert.equal(r.code, 0);
  const p = r.json.posts.find((x) => x.target === 'instagram-reel');
  assert.equal(p.again[0].postId, 'post-111');
  assert.ok(r.json.posts.filter((x) => x.target !== 'instagram-reel').every((x) => !x.again), 'only the repeated post says what it repeats');
  assert.deepEqual(r.json.needsYes, []);
  await assert.rejects(() => planIt(d, { again: true }), /--again/);
  await assert.rejects(() => planIt(d, { again: 'myspace' }), /myspace/);
});

test('no warning for another version, another channel, or an earlier post that ended in an error', async () => {
  const d = await withDrafts();
  await writeVideoVersion(d, 'reel', 2);
  assert.equal((await planIt(d)).code, 0, 'the newest version, v-2, was never posted');
  assert.equal((await planIt(d, { versions: 'reel:1' })).code, 4, 'but v-1 was');
  const e = await reelFolder();
  await draft(e, 'post-err', { status: 'error' });
  await draft(e, 'post-other', { channel: 'instagram-9' });
  assert.equal((await planIt(e)).code, 0);
});

test('a version already scheduled or sent to the channel warns too, with its time', async () => {
  const d = await reelFolder();
  await draft(d, 'post-111', { status: 'scheduled' });
  await sub(d, 'schedule', { posts: 'post-111', done: true, due: '2026-12-20T17:00:00-05:00' });
  const r = await planIt(d);
  assert.equal(r.code, 4);
  assert.match(r.json.needsYes[0].warning, /scheduled/);
  assert.match(r.json.needsYes[0].warning, /2026-12-20T17:00:00-05:00/);
});

test('the skill: scheduling needs "yes, schedule", shows channel, text and time first, and points at its reference', async () => {
  const { readLf } = await import('./posts-fixtures.mjs');
  const dir = path.join(import.meta.dirname, '..', 'skills', 'cirg-schedule-posts');
  const skill = readLf(dir, 'SKILL.md');
  const body = skill.split('### Schedule after "yes, schedule"')[1].split('\n### ')[0];
  assert.match(body, /yes, schedule/);
  assert.match(body, /channel/i);
  assert.match(body, /text/i);
  assert.match(body, /time/i);
  assert.match(body, /references\/scheduling\.md/);
  assert.match(body, /cirg:posts -- schedule/);
  assert.doesNotMatch(body, /not ready yet/i);
  assert.match(skill, /\| `references\/scheduling\.md` \|/);
  assert.ok(fs.existsSync(path.join(dir, 'references', 'scheduling.md')));
  const ref = readLf(dir, 'references', 'scheduling.md');
  for (const word of ['--posts', '--at', '--done', '--again', 'list', 'queue', 'time zone']) assert.ok(ref.includes(word), word);
  assert.doesNotMatch(ref.replace(/never[^.\n]*shareNow[^.\n]*/gi, ''), /mode[^.\n]*shareNow/i, 'it never tells the agent to use share now');
});
