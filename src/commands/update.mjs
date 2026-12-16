// cirg update [--check]   install the newest release into this work folder and refresh the skills (ADR 0026).
// .env, cirg.json, footage/, projects/ and output/ are kept: init never overwrites them. The new version's own init does the
// refresh, so files a release adds or retires are handled by the code that knows about them.
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { latestRelease, ownVersion, compareVersions } from '../release.mjs';
import { readAgents } from '../chosen.mjs';

export async function update(cwd, { check = false, latest, current = ownVersion(), spawn = spawnSync, log = console.log } = {}) {
  const rel = latest === undefined ? await latestRelease() : latest;
  if (!rel) {
    log('✗ Could not reach GitHub to look for a new version. Check the internet connection and try again.');
    return 1;
  }
  if (compareVersions(rel.version, current) <= 0) {
    log(`✓ Up to date (v${current}).`);
    return 0;
  }
  if (check) {
    log(`Update available: v${rel.version} (this folder has v${current}).`);
    return 0;
  }
  log(`Updating from v${current} to v${rel.version} (can take a minute)...`);
  const shell = process.platform === 'win32';
  const r = spawn('npm', ['install', '--save-dev', '--no-audit', '--no-fund', rel.url], { cwd, stdio: 'inherit', shell });
  if (r.status !== 0) {
    log('✗ The update did not install. Check the internet connection and try again; nothing in this folder was changed.');
    return 1;
  }
  // Run the newly installed init, not this (old) code.
  const bin = path.join(cwd, 'node_modules', 'cirg', 'bin', 'cirg.mjs');
  if (!fs.existsSync(bin)) {
    log('✗ The new version is missing from node_modules. Run the install command from the setup guide again.');
    return 1;
  }
  const agents = readAgents(cwd);
  const i = spawn(process.execPath, [bin, 'init', '--agent', agents ? agents.join(',') : 'auto'], { cwd, stdio: 'inherit' });
  if (i.status !== 0) {
    log('✗ The new version is installed but the skills were not refreshed. Run: npm run cirg:update');
    return 1;
  }
  log(`✓ Updated to v${rel.version}. Quit and reopen your agent so it loads the new skills.`);
  return 0;
}

export default async function updateCommand({ flags, cwd }) {
  return update(cwd, { check: !!flags.check });
}
