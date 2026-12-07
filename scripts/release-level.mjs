// Usage: printf '<branch name or PR title per line>' | node scripts/release-level.mjs
// Prints the bump a release needs from the branches/titles merged since main (Conventional Commits):
//   major  breaking: a "!" after the type (feat!/x, feat!: x) or "BREAKING CHANGE" / "BREAKING:" anywhere
//   minor  feat
//   patch  fix
//   none   everything else (docs, chore, style, refactor, test, ci, ...): no bump, no tag, no release
import { readFileSync } from 'node:fs';
const lines = readFileSync(0, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
const rank = { none: 0, patch: 1, minor: 2, major: 3 };
let level = 'none';
const raise = (l) => { if (rank[l] > rank[level]) level = l; };
for (const l of lines) {
  if (/BREAKING[ -]CHANGE|BREAKING:/i.test(l) || /^[a-z]+(\([^)]*\))?!(\/|:)/i.test(l)) raise('major');
  else if (/^feat(\([^)]*\))?(\/|:)/i.test(l)) raise('minor');
  else if (/^fix(\([^)]*\))?(\/|:)/i.test(l)) raise('patch');
}
console.log(level);
