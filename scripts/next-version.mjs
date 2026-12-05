// Usage: node scripts/next-version.mjs <main-version> <current-version> <patch|minor|major>
// Prints the version staging should have, or nothing if it should be left alone.
// Left alone: a version someone set by hand (not main's version or one of its three bumps).
const [main, current, level = 'patch'] = process.argv.slice(2);
const bump = (v, l) => {
  const [a, b, c] = v.split('.').map(Number);
  return l === 'major' ? `${a + 1}.0.0` : l === 'minor' ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`;
};
const candidates = ['patch', 'minor', 'major'].map((l) => bump(main, l));
const target = bump(main, level);
if ((current === main || candidates.includes(current)) && current !== target) console.log(target);
