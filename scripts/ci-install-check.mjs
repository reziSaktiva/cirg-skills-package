// CI only: checks a work folder made the way editors make it (release file + init). Usage: node scripts/ci-install-check.mjs <folder>
// Prints one line per check and exits 1 if any failed.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const dir = path.resolve(process.argv[2] ?? '.');
const has = (f) => fs.existsSync(path.join(dir, f));
const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
const npm = (args) => spawnSync('npm', args, { cwd: dir, encoding: 'utf8', shell: process.platform === 'win32' });
const results = [];
const check = (what, ok) => results.push([what, !!ok]);

for (const skill of ['cirg-setup', 'cirg-keyword-research', 'cirg-create-recipe-draft', 'cirg-image-edit', 'cirg-create-short-videos']) {
  check(`${skill} in .agents/skills and .claude/skills`, has(`.agents/skills/${skill}/SKILL.md`) && has(`.claude/skills/${skill}/SKILL.md`));
}
check('AGENTS.md and CLAUDE.md', has('AGENTS.md') && has('CLAUDE.md'));
check('Ahrefs MCP for claude, codex, cursor', has('.mcp.json') && has('.codex/config.toml') && has('.cursor/mcp.json'));
check('.env is ignored by git', /^\/?\.env\s*$/m.test(fs.readFileSync(path.join(dir, '.gitignore'), 'utf8')));
check('cirg scripts (doctor, update, auth)', ['cirg:doctor', 'cirg:update', 'cirg:auth'].every((s) => pkg.scripts?.[s]));
check('ffmpeg-static allowed to run its install script', pkg.allowScripts?.['ffmpeg-static'] === true);
check('pinned to an exact release, not "latest"', !/releases\/latest\//.test(JSON.stringify({ ...pkg.dependencies, ...pkg.devDependencies })));
check('ffmpeg downloaded', ['ffmpeg', 'ffmpeg.exe'].some((f) => has(`node_modules/ffmpeg-static/${f}`)));
const refs = path.join(dir, 'node_modules/cirg/skills/cirg-create-short-videos/references');
const videos = fs.existsSync(refs) ? fs.readdirSync(refs).filter((f) => f.endsWith('.mp4')) : [];
check('example videos: 5 reels and 5 stories', videos.filter((f) => f.endsWith('-reel.mp4')).length === 5 && videos.filter((f) => f.endsWith('-story.mp4')).length === 5);
try {
  createRequire(path.join(dir, 'node_modules', 'cirg', 'package.json'))('sharp');
  check('sharp loads', true);
} catch (e) { check(`sharp loads (${e.message.split('\n')[0]})`, false); }
const doctor = npm(['run', 'cirg:doctor', '--', '--offline']);
check('doctor runs and gives a verdict', /^(NOT )?READY/m.test(doctor.stdout));

for (const [what, ok] of results) console.log(`${ok ? '✓' : '✗'} ${what}`);
if (!/^(NOT )?READY/m.test(doctor.stdout)) console.log(doctor.stdout, doctor.stderr);
process.exit(results.every(([, ok]) => ok) ? 0 : 1);
