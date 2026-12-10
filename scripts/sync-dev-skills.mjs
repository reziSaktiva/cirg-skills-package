// Copies the dev skills from .agents/skills (the source) into .claude/skills and .cursor/skills as real files, so a clone works anywhere.
// Run: node scripts/sync-dev-skills.mjs. test/dev-skills-sync.test.mjs fails when the copies differ.
import fs from 'node:fs';
import path from 'node:path';

export const DEV_SKILLS = ['domain-modeling', 'grill-me', 'grill-with-docs', 'grilling', 'setup-matt-pocock-skills', 'writing-for-agents'];
export const COPIES = ['.claude/skills', '.cursor/skills'];

export function sync(root) {
  for (const copy of COPIES) for (const name of DEV_SKILLS) {
    const dest = path.join(root, copy, name);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(path.join(root, '.agents/skills', name), dest, { recursive: true });
  }
}

if (import.meta.url === new URL(process.argv[1], 'file://').href) {
  sync(process.cwd());
  console.log(`Synced ${DEV_SKILLS.length} dev skills into ${COPIES.join(' and ')}.`);
}
