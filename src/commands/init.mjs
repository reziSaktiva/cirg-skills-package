import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureGitignore } from '../env.mjs';

const SKILLS_DIR = fileURLToPath(new URL('../../skills', import.meta.url));
const TARGETS = { claude: '.claude/skills', agents: '.agents/skills' };
export const IGNORED = ['.env', 'reference/', 'results/', 'drafts/'];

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
  console.log(`Installed ${names.length} skills into ${targets.join(' and ')}:`);
  for (const n of names) console.log(`  - ${n}`);
  if (added.length) console.log(`Added to .gitignore: ${added.join(', ')}`);
  console.log('\nNext: open this folder in Claude Code and ask for a keyword research run or a recipe draft.');
  console.log('The skill will tell you if a credential is missing (you can also run: npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git auth <notion|dataforseo|wp>).');
  return 0;
}
