import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveJobs, readChosen, chosenSkills, writeChosen, servicesFor, JOB_SKILLS } from '../src/chosen.mjs';
import { doctor, format } from '../src/commands/doctor.mjs';
import doctorCommand from '../src/commands/doctor.mjs';
import skillsCommand from '../src/commands/skills.mjs';
import { defaultServices } from '../src/commands/auth.mjs';
import { installAgentFiles } from '../src/agent-files.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));
const quiet = async (fn) => {
  const log = console.log;
  console.log = () => {};
  try { return await fn(); } finally { console.log = log; }
};

// A work folder with everything but keys, so only the chosen skills decide the verdict.
function workFolder() {
  const d = tmp();
  fs.mkdirSync(path.join(d, '.claude/skills/cirg-setup'), { recursive: true });
  fs.writeFileSync(path.join(d, '.claude/skills/cirg-setup/SKILL.md'), 'x');
  installAgentFiles(d, ['claude']);
  fs.writeFileSync(path.join(d, '.gitignore'), '.env\n');
  return d;
}

test('resolveJobs takes short names, full names, commas and all, in a fixed order', () => {
  assert.deepEqual(resolveJobs(['videos,images']), ['cirg-image-edit', 'cirg-create-short-videos']);
  assert.deepEqual(resolveJobs(['Keywords', 'cirg-create-recipe-draft']), ['cirg-keyword-research', 'cirg-create-recipe-draft']);
  assert.deepEqual(resolveJobs(['all']), JOB_SKILLS);
  assert.deepEqual(resolveJobs(['images', 'image-edit']), ['cirg-image-edit']);
  assert.throws(() => resolveJobs(['cooking']), /Unknown job "cooking"/);
  assert.throws(() => resolveJobs(['cooking']), /full-videos/, 'the error lists the full-video job');
  assert.throws(() => resolveJobs([]), /Unknown job/);
});

test('cirg.json: no file or a bad one means every skill; writing keeps other keys', () => {
  const d = tmp();
  assert.equal(readChosen(d), null);
  assert.deepEqual(chosenSkills(d), JOB_SKILLS);
  fs.writeFileSync(path.join(d, 'cirg.json'), '{ broken');
  assert.equal(readChosen(d), null);
  fs.writeFileSync(path.join(d, 'cirg.json'), '{"other":1,"skills":["cirg-setup"]}');
  assert.equal(readChosen(d), null, 'no known job skill: treated as nothing chosen');
  writeChosen(d, ['cirg-image-edit']);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(d, 'cirg.json'), 'utf8')), { other: 1, skills: ['cirg-image-edit'] });
  assert.deepEqual(readChosen(d), ['cirg-image-edit']);
});

test('servicesFor and the keys form default ask only for what the chosen jobs use', () => {
  assert.deepEqual(servicesFor(['cirg-image-edit']), []);
  assert.deepEqual(servicesFor(['cirg-create-short-videos', 'cirg-keyword-research']), ['elevenlabs', 'notion', 'ahrefs']);
  assert.deepEqual(servicesFor(['cirg-create-recipe-draft']), ['notion', 'wp']);
  assert.deepEqual(servicesFor(['cirg-create-recipe-draft'], { optional: false }), []);
  assert.deepEqual(defaultServices([], ['cirg-create-short-videos']), ['elevenlabs']);
  assert.ok(defaultServices([], null).length >= 4, 'nothing chosen: every service');
  assert.ok(defaultServices(['all'], ['cirg-image-edit']).includes('notion'), 'all still means all');
  assert.deepEqual(defaultServices(['wp', 'wp'], ['cirg-image-edit']), ['wp']);
});

test('doctor: only chosen skills must be ready; the others show as not set up', async () => {
  const d = workFolder();
  writeChosen(d, ['cirg-create-short-videos']);
  const env = { ELEVENLABS_API_KEY: 'k', ELEVENLABS_VOICE_ID: 'v' };
  const r = await doctor({ cwd: d, offline: true, env });
  assert.deepEqual(r.chosen, ['cirg-create-short-videos']);
  const kw = r.skills.find((s) => s.skill === 'cirg-keyword-research');
  assert.equal(kw.chosen, false);
  assert.deepEqual(kw.issues, [], 'not checked, so no Notion or Ahrefs complaint');
  const vid = r.skills.find((s) => s.skill === 'cirg-create-short-videos');
  assert.equal(r.ready, vid.ready, 'the verdict follows the chosen skill alone');
  const text = format(r);
  assert.match(text, /not set up {2}Keyword research \(not chosen/);
  if (r.ready) assert.match(text, /^READY: every skill you chose can be used\./);
  const without = await doctor({ cwd: d, offline: true, env: {} });
  assert.equal(without.ready, false);
  assert.match(format(without), /^NOT READY: a skill you chose needs one more step\./);
});

test('doctor: nothing chosen keeps the old all-skills verdict', async () => {
  const r = await doctor({ cwd: workFolder(), offline: true, env: {} });
  assert.equal(r.chosen, null);
  assert.ok(r.skills.every((s) => s.chosen));
  assert.match(format(r), /^NOT READY: some skills need one more step\./);
});

test('doctor exits 1 when a chosen skill is not ready, 0 when it is', async () => {
  const d = workFolder();
  writeChosen(d, ['cirg-keyword-research']);
  assert.equal(await quiet(() => doctorCommand({ flags: { offline: true }, cwd: d })), 1);
  writeChosen(d, ['cirg-image-edit']);
  const r = await doctor({ cwd: d, offline: true, env: {} });
  assert.equal(await quiet(() => doctorCommand({ flags: { offline: true }, cwd: d })), r.ready ? 0 : 1);
});

test('cirg skills choose saves the jobs; a bad name saves nothing', async () => {
  const d = tmp();
  assert.equal(await quiet(() => skillsCommand({ args: ['choose', 'images,', 'videos'], cwd: d })), 0);
  assert.deepEqual(readChosen(d), ['cirg-image-edit', 'cirg-create-short-videos']);
  await assert.rejects(() => skillsCommand({ args: ['choose', 'nope'], cwd: d }), /Unknown job/);
  assert.deepEqual(readChosen(d), ['cirg-image-edit', 'cirg-create-short-videos']);
  assert.equal(await quiet(() => skillsCommand({ args: [], cwd: d })), 0);
});

test('full videos is its own job, chosen by full-videos, full-video or youtube, and needs no service keys', () => {
  for (const name of ['full-videos', 'full-video', 'youtube']) assert.deepEqual(resolveJobs([name]), ['cirg-create-full-videos']);
  assert.deepEqual(resolveJobs(['videos']), ['cirg-create-short-videos'], 'videos still means the short videos');
  assert.deepEqual(resolveJobs(['youtube,videos']), ['cirg-create-short-videos', 'cirg-create-full-videos']);
  assert.ok(resolveJobs(['all']).includes('cirg-create-full-videos'));
  assert.deepEqual(servicesFor(['cirg-create-full-videos']), []);
  assert.deepEqual(defaultServices([], ['cirg-create-full-videos']), []);
});

test('doctor: the full-video job is READY with a working ffmpeg and no keys, NOT READY when the steadying filters are missing', async () => {
  const d = workFolder();
  writeChosen(d, ['cirg-create-full-videos']);
  const ok = await doctor({ cwd: d, offline: true, env: {}, ffmpeg: process.execPath, filters: () => [] });
  const full = ok.skills.find((s) => s.skill === 'cirg-create-full-videos');
  assert.deepEqual(full.issues, []);
  assert.equal(full.label, 'Full videos');
  assert.equal(ok.ready, true);
  assert.match(format(ok), /^READY: every skill you chose can be used\./);
  assert.equal(ok.skills.find((s) => s.skill === 'cirg-create-short-videos').chosen, false, 'short videos not chosen, so not asked for ElevenLabs');

  const lacking = await doctor({ cwd: d, offline: true, env: {}, ffmpeg: process.execPath, filters: () => ['vidstabdetect'], platform: 'linux' });
  assert.equal(lacking.ready, false);
  assert.ok(lacking.skills.find((s) => s.skill === 'cirg-create-full-videos').issues.some((i) => /steady shaky shots/.test(i.what)));

  const noTool = await doctor({ cwd: d, offline: true, env: {}, ffmpeg: path.join(d, 'nope') });
  assert.ok(noTool.skills.find((s) => s.skill === 'cirg-create-full-videos').issues.some((i) => /Video tool \(ffmpeg\)/.test(i.what)));
});

test('doctor: choosing only short videos does not need the full-video job, and the ffmpeg check still follows it', async () => {
  const d = workFolder();
  writeChosen(d, ['cirg-create-short-videos']);
  const r = await doctor({ cwd: d, offline: true, env: { ELEVENLABS_API_KEY: 'k', ELEVENLABS_VOICE_ID: 'v' }, ffmpeg: process.execPath, filters: () => ['vidstabdetect'], platform: 'linux' });
  assert.equal(r.skills.find((s) => s.skill === 'cirg-create-full-videos').chosen, false);
  assert.ok(r.skills.find((s) => s.skill === 'cirg-create-short-videos').issues.some((i) => /steady shaky shots/.test(i.what)));
});
