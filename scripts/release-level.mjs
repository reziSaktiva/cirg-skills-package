// Usage: printf '<branch name or PR title per line>' | node scripts/release-level.mjs
// Prints the bump a release needs, from the branches/titles merged since main:
//   major  a breaking change: "BREAKING" anywhere, or a type with "!" (feat!/x, fix!: x)
//   minor  a new feature: branch type "feat"
//   patch  everything else (fix, refactor, ci, test, chore, docs)
import { readFileSync } from 'node:fs';
const lines = readFileSync(0, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
let level = 'patch';
for (const l of lines) {
  if (/BREAKING/i.test(l) || /^[a-z]+!(\/|:)/i.test(l)) { level = 'major'; break; }
  if (/^feat(\/|:|\()/i.test(l)) level = 'minor';
}
console.log(level);
