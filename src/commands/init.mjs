import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { ensureGitignore } from '../env.mjs';

const SKILLS_DIR = fileURLToPath(new URL('../../skills', import.meta.url));
const TARGETS = { claude: '.claude/skills', agents: '.agents/skills' };
export const IGNORED = ['.env', 'reference/', 'results/', 'drafts/', 'node_modules/'];
const PKG_DIR = fileURLToPath(new URL('../..', import.meta.url));
const REPO = 'git+https://github.com/reziSaktiva/cook-it-real-good-skill.git';

// Install this CLI into the working folder so skills run `npx --no-install cirg ...` instantly,
// without npx re-resolving the git tag on every call.
export function installCli(cwd, { spec = process.env.CIRG_SPEC, spawn = spawnSync } = {}) {
  if (path.resolve(cwd) === path.resolve(PKG_DIR)) return { skipped: true };
  const version = JSON.parse(fs.readFileSync(path.join(PKG_DIR, 'package.json'), 'utf8')).version;
  const target = spec || `${REPO}#v${version}`;
  const pkgFile = path.join(cwd, 'package.json');
  if (!fs.existsSync(pkgFile)) fs.writeFileSync(pkgFile, JSON.stringify({ name: 'cirg-work', private: true }, null, 2) + '\n');
  const r = spawn('npm', ['install', '--save-dev', '--no-audit', '--no-fund', target], { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
  return { ok: r.status === 0, target };
}

export function installSkills(cwd, agent = 'claude') {
  const targets = agent === 'all' ? Object.values(TARGETS) : [TARGETS[agent]];
  if (targets.includes(undefined)) throw new Error(`Unknown --agent "${agent}". Use claude, agents or all.`);
  const names = fs.readdirSync(SKILLS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  for (const t of targets) {
    for (const name of names) {
      const dest = path.join(cwd, t, name);
      fs.rmSync(dest, { recursive: true, force: true });
      fs.cpSync(path.join(SKILLS_DIR, name), dest, { recursive: true });
    }
  }
  return { names, targets };
}

export default async function init({ flags, cwd }) {
  const { names, targets } = installSkills(cwd, flags.agent || 'claude');
  const added = ensureGitignore(cwd, IGNORED);
  if (!flags['no-install']) {
    console.log('\nInstalling the cirg tool into this folder (one time, can take a minute)...');
    const r = installCli(cwd);
    if (r.ok === false) {
      console.error('\nCould not install the cirg tool. Check your internet and GitHub sign-in (gh auth status), then run the same install command again.');
      return 1;
    }
  }
  console.log(`Installed ${names.length} skills into ${targets.join(' and ')}:`);
  for (const n of names) console.log(`  - ${n}`);
  if (added.length) console.log(`Added to .gitignore: ${added.join(', ')}`);
  console.log('\nNext: open this folder in Claude Code and ask for a keyword research run or a recipe draft.');
  console.log('The skill will tell you if a credential is missing (you can also run: npx --no-install cirg auth <notion|dataforseo|wp>).');
  return 0;
}
