// Usage: node scripts/next-version.mjs <main-version> <current-version> <patch|minor|major>
// Prints the version staging should have, or nothing if it should be left alone.
// Left alone: a version someone set by hand (not main's version or one of its three bumps).
const [main, current, level = 'patch'] = process.argv.slice(2);
const bump = (v, l) => {
  const [a, b, c] = v.split('.').map(Number);
  return l === 'major' ? `${a + 1}.0.0` : l === 'minor' ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`;
};
const gt = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const candidates = ['patch', 'minor', 'major'].map((l) => bump(main, l));
const target = bump(main, level);
// Never lowers a version: only raise when target is higher than what staging has.
if ((current === main || candidates.includes(current)) && gt(target, current)) console.log(target);
