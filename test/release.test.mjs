import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { releaseUrl, LATEST_URL, compareVersions, latestRelease, ownVersion } from '../src/release.mjs';
import { installCli } from '../src/commands/init.mjs';
import { update } from '../src/commands/update.mjs';
import { doctor, format } from '../src/commands/doctor.mjs';
import { writeConfig } from '../src/chosen.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-'));
const root = path.resolve(import.meta.dirname, '..');

// The 5 smallest reels and 5 smallest stories ship to editors; the rest stay in the repo (references/.npmignore).
const SHIPPED_VIDEOS = [
  'oatmeal-smoothies-reel', 'apple-salad-reel', 'air-fryer-garlic-bread-reel', 'air-fryer-baked-banana-chips-reel', 'salmon-air-fryer-reel',
  'mango-pudding-story', 'gigi-hadid-pasta-story', 'chicken-alfredo-pasta-story', 'apple-salad-story', 'air-fryer-baked-banana-chips-story',
].map((n) => `${n}.mp4`).sort();

test('the release file ships the 10 chosen videos, every frame sheet, and no other video', () => {
  const [pack] = JSON.parse(execSync('npm pack --dry-run --json', { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  const files = pack.files.map((f) => f.path);
  const refs = 'skills/cirg-create-short-videos/references/';
  assert.deepEqual(files.filter((f) => f.endsWith('.mp4')).map((f) => path.basename(f)).sort(), SHIPPED_VIDEOS);
  const sheets = fs.readdirSync(path.join(root, refs)).filter((f) => f.endsWith('-frames.jpg'));
  for (const s of sheets) assert.ok(files.includes(refs + s), s);
  for (const v of SHIPPED_VIDEOS) assert.ok(fs.readFileSync(path.join(root, refs, v.includes('-reel') ? 'reel-examples.md' : 'story-examples.md'), 'utf8').includes(v.replace(/-(reel|story)\.mp4$/, '')), `${v} named in the examples file`);
});

test('release URLs and version order', () => {
  assert.equal(releaseUrl('0.13.0'), 'https://github.com/reziSaktiva/cirg-skills-package/releases/download/v0.13.0/cirg.tgz');
  assert.equal(releaseUrl('v1.2.3'), releaseUrl('1.2.3'));
  assert.match(LATEST_URL, /releases\/latest\/download\/cirg\.tgz$/);
  assert.equal(compareVersions('0.13.0', '0.12.9'), 1);
  assert.equal(compareVersions('v0.12.0', '0.12.0'), 0);
  assert.equal(compareVersions('0.9.1', '0.10.0'), -1);
  assert.match(ownVersion(), /^\d+\.\d+\.\d+/);
});

test('latestRelease reads the newest release with the install file, and is null otherwise', async () => {
  const reply = (body, ok = true) => async () => ({ ok, json: async () => body });
  assert.deepEqual(await latestRelease({ fetchImpl: reply({ tag_name: 'v0.13.0', assets: [{ name: 'cirg.tgz' }] }) }), { version: '0.13.0', url: releaseUrl('0.13.0') });
  assert.equal(await latestRelease({ fetchImpl: reply({ tag_name: 'v0.12.0', assets: [] }) }), null, 'an older release without the file');
  assert.equal(await latestRelease({ fetchImpl: reply({}, false) }), null);
  assert.equal(await latestRelease({ fetchImpl: async () => { throw new Error('offline'); } }), null);
});

test('installCli: run from the copy already in node_modules, it only pins "latest" to the installed version (one download)', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ devDependencies: { cirg: LATEST_URL } }));
  const r = installCli(d, { spec: undefined, pkgDir: path.join(d, 'node_modules', 'cirg'), version: '0.13.0', spawn: () => assert.fail('must not download again') });
  assert.equal(r.ok, true);
  const pkg = JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8'));
  assert.equal(pkg.devDependencies.cirg, releaseUrl('0.13.0'));
  assert.equal(pkg.scripts['cirg:update'], 'cirg update');
});

test('installCli allows ffmpeg-static\'s install script and reruns it when the video tool is missing', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ allowScripts: { sharp: false } }));
  fs.mkdirSync(path.join(d, 'node_modules/ffmpeg-static'), { recursive: true });
  const calls = [];
  const spawn = (cmd, args) => (calls.push(args.join(' ')), { status: 0 });
  const opts = { spec: undefined, pkgDir: path.join(d, 'node_modules', 'cirg'), version: '0.13.0', spawn };
  assert.equal(installCli(d, opts).rebuilt, true);
  assert.deepEqual(calls, ['rebuild ffmpeg-static']);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')).allowScripts, { 'ffmpeg-static': true, sharp: false });
  fs.writeFileSync(path.join(d, 'node_modules/ffmpeg-static', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'), '');
  assert.equal(installCli(d, opts).rebuilt, undefined, 'present: nothing to rerun');
  assert.equal(calls.length, 1);
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ allowScripts: { 'ffmpeg-static': false } }));
  installCli(d, opts);
  assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')).allowScripts['ffmpeg-static'], false, 'a denial is kept');
});

test('installCli: run from elsewhere (npx, an older guide) it installs this version\'s release file, or CIRG_SPEC', () => {
  const d = tmp();
  const calls = [];
  const spawn = (cmd, args) => (calls.push(args.at(-1)), { status: 0 });
  installCli(d, { spec: undefined, pkgDir: tmp(), version: '0.13.0', spawn });
  installCli(d, { spec: 'github:me/fork#branch', pkgDir: tmp(), version: '0.13.0', spawn });
  assert.deepEqual(calls, [releaseUrl('0.13.0'), 'github:me/fork#branch']);
});

test('cirg update: up to date, check only, offline, and a full update that runs the new init with the saved agents', async () => {
  const d = tmp();
  const out = [];
  const log = (l) => out.push(l);
  const fail = () => assert.fail('must not run anything');
  assert.equal(await update(d, { latest: { version: '0.12.0', url: 'u' }, current: '0.12.0', spawn: fail, log }), 0);
  assert.match(out.at(-1), /Up to date/);
  assert.equal(await update(d, { check: true, latest: { version: '0.13.0', url: 'u' }, current: '0.12.0', spawn: fail, log }), 0);
  assert.match(out.at(-1), /Update available: v0\.13\.0/);
  assert.equal(await update(d, { latest: null, current: '0.12.0', spawn: fail, log }), 1);

  writeConfig(d, { agents: ['cursor', 'codex'] });
  const calls = [];
  const spawn = (cmd, args) => {
    calls.push(args);
    if (args[0] === 'install') {
      fs.mkdirSync(path.join(d, 'node_modules/cirg/bin'), { recursive: true });
      fs.writeFileSync(path.join(d, 'node_modules/cirg/bin/cirg.mjs'), '');
    }
    return { status: 0 };
  };
  assert.equal(await update(d, { latest: { version: '0.13.0', url: releaseUrl('0.13.0') }, current: '0.12.0', spawn, log }), 0);
  assert.equal(calls[0].at(-1), releaseUrl('0.13.0'));
  assert.deepEqual(calls[1].slice(1), ['init', '--agent', 'cursor,codex']);
  assert.match(out.at(-1), /Updated to v0\.13\.0/);
  assert.equal(await update(tmp(), { latest: { version: '0.13.0', url: 'u' }, current: '0.12.0', spawn: () => ({ status: 1 }), log }), 1, 'failed download');
});

test('doctor mentions a newer release as advice, never as a failure', async () => {
  const d = tmp();
  const r = await doctor({ cwd: d, offline: true, env: {}, latest: { version: '9.0.0', url: 'u' }, version: '0.12.0' });
  assert.equal(r.update.version, '9.0.0');
  assert.match(format(r), /Update available: v9\.0\.0 \(you have v0\.12\.0\)/);
  assert.equal((await doctor({ cwd: d, offline: true, env: {}, latest: { version: '0.12.0', url: 'u' }, version: '0.12.0' })).update, null);
  assert.equal((await doctor({ cwd: d, offline: true, env: {} })).update, null, 'offline: no lookup');
});
