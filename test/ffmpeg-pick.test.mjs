import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pickFfmpeg, missingFilters, BREW_FFMPEG, BREW_FFMPEG_INSTALL } from '../src/video/ffmpeg.mjs';
import { doctor, format } from '../src/commands/doctor.mjs';
import { writeConfig } from '../src/chosen.mjs';

test('pickFfmpeg: Homebrew ffmpeg on a Mac when it is there, the bundled one otherwise and on other systems', () => {
  const only = (...files) => (f) => files.includes(f);
  assert.equal(pickFfmpeg({ platform: 'darwin', exists: only(...BREW_FFMPEG), bundled: '/b' }), '/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg', 'ffmpeg-full on Apple silicon first');
  assert.equal(pickFfmpeg({ platform: 'darwin', exists: only('/usr/local/opt/ffmpeg-full/bin/ffmpeg', '/usr/local/bin/ffmpeg'), bundled: '/b' }), '/usr/local/opt/ffmpeg-full/bin/ffmpeg', 'ffmpeg-full on an Intel Mac, before the plain one');
  assert.equal(pickFfmpeg({ platform: 'darwin', exists: only('/opt/homebrew/bin/ffmpeg'), bundled: '/b' }), '/opt/homebrew/bin/ffmpeg', 'only the plain ffmpeg (the doctor then asks for ffmpeg-full)');
  assert.equal(pickFfmpeg({ platform: 'darwin', exists: only('/usr/local/bin/ffmpeg'), bundled: '/b' }), '/usr/local/bin/ffmpeg', 'Intel Mac');
  assert.equal(pickFfmpeg({ platform: 'darwin', exists: only(), bundled: '/b' }), '/b', 'no Homebrew ffmpeg yet');
  assert.equal(pickFfmpeg({ platform: 'win32', exists: () => true, bundled: '/b' }), '/b');
  assert.equal(pickFfmpeg({ platform: 'linux', exists: () => true, bundled: '/b' }), '/b');
});

test('missingFilters: reads ffmpeg -filters; null when ffmpeg cannot run', () => {
  const list = (names) => () => ({ status: 0, stdout: `Filters:\n  T.. = Timeline support\n${names.map((n) => ` ... ${n}            V->V       about ${n}`).join('\n')}\n` });
  const bin = process.execPath; // any file that exists
  assert.deepEqual(missingFilters(bin, list(['vidstabdetect', 'vidstabtransform', 'subtitles', 'scale'])), []);
  assert.deepEqual(missingFilters(bin, list(['scale', 'vidstabdetectx'])), ['vidstabdetect', 'vidstabtransform', 'subtitles'], 'a longer name does not count');
  assert.equal(missingFilters(bin, () => ({ status: 1, stdout: '' })), null);
  assert.equal(missingFilters(path.join(os.tmpdir(), 'no-such-ffmpeg')), null);
});

test('doctor: a Mac ffmpeg without the stabiliser or subtitles makes videos NOT READY with the Homebrew fix', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-ff-'));
  writeConfig(d, { skills: ['cirg-create-short-videos'] });
  const env = { ELEVENLABS_API_KEY: 'k', ELEVENLABS_VOICE_ID: 'v' };
  const run = (opts) => doctor({ cwd: d, offline: true, env, ffmpeg: process.execPath, latest: null, ...opts }).then((r) => r.skills.find((s) => s.skill === 'cirg-create-short-videos'));
  const mac = await run({ platform: 'darwin', filters: () => ['vidstabdetect', 'vidstabtransform', 'subtitles'] });
  const issue = mac.issues.find((i) => /video tool cannot/.test(i.what));
  assert.match(issue.what, /steady shaky shots or add the story subtitles/);
  assert.ok(issue.fix.includes(BREW_FFMPEG_INSTALL), issue.fix);
  // The plain `brew install ffmpeg` has no vidstab or libass: the fix must be ffmpeg-full.
  assert.equal(BREW_FFMPEG_INSTALL, 'brew install ffmpeg-full');
  assert.doesNotMatch(issue.what, /is missing$/);
  const linux = await run({ platform: 'linux', filters: () => ['subtitles'] });
  assert.doesNotMatch(linux.issues.find((i) => /video tool cannot/.test(i.what)).fix, /brew/);
  const ok = await run({ platform: 'darwin', filters: () => [] });
  assert.equal(ok.issues.some((i) => /video tool cannot/.test(i.what)), false);
  // Not chosen: ffmpeg is not even asked.
  writeConfig(d, { skills: ['cirg-image-edit'] });
  let asked = false;
  const r = await doctor({ cwd: d, offline: true, env, ffmpeg: process.execPath, latest: null, platform: 'darwin', filters: () => { asked = true; return ['subtitles']; } });
  assert.equal(asked, false);
  assert.doesNotMatch(format(r), /video tool cannot/);
});
