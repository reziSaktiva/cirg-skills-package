// CI only: checks a work folder made the way editors make it (release file + init). Usage: node scripts/ci-install-check.mjs <folder>
// Prints one line per check and exits 1 if any failed.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const dir = path.resolve(process.argv[2] ?? '.');
const has = (f) => fs.existsSync(path.join(dir, f));
const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
const npm = (args) => spawnSync('npm', args, { cwd: dir, encoding: 'utf8', shell: process.platform === 'win32' });
const results = [];
const check = (what, ok) => results.push([what, !!ok]);

for (const skill of ['cirg-setup', 'cirg-keyword-research', 'cirg-create-recipe-draft', 'cirg-image-edit', 'cirg-create-short-videos', 'cirg-create-full-videos', 'cirg-schedule-posts']) {
  check(`${skill} in .agents/skills and .claude/skills`, has(`.agents/skills/${skill}/SKILL.md`) && has(`.claude/skills/${skill}/SKILL.md`));
}
check('AGENTS.md and CLAUDE.md', has('AGENTS.md') && has('CLAUDE.md'));
check('Ahrefs MCP for claude, codex, cursor', has('.mcp.json') && has('.codex/config.toml') && has('.cursor/mcp.json'));
check('.env is ignored by git', /^\/?\.env\s*$/m.test(fs.readFileSync(path.join(dir, '.gitignore'), 'utf8')));
check('cirg scripts (doctor, update, auth)', ['cirg:doctor', 'cirg:update', 'cirg:auth'].every((s) => pkg.scripts?.[s]));
check('ffmpeg-static allowed to run its install script', pkg.allowScripts?.['ffmpeg-static'] === true);
check('pinned to an exact release, not "latest"', !/releases\/latest\//.test(JSON.stringify({ ...pkg.dependencies, ...pkg.devDependencies })));
check('ffmpeg downloaded', ['ffmpeg', 'ffmpeg.exe'].some((f) => has(`node_modules/ffmpeg-static/${f}`)));
// The filters and encoder the video skill uses. A build without one still runs, but that step is skipped or fails:
// without vidstab a shaky shot is left unsteadied, without libass the story has no subtitles.
// The ffmpeg the installed tool picks: the bundled one, or Homebrew's on a Mac (ADR 0028).
const { FFMPEG: ffmpegBin } = await import(pathToFileURL(path.join(dir, 'node_modules/cirg/src/video/ffmpeg.mjs')).href);
console.log(`ffmpeg used: ${ffmpegBin}`);
if (ffmpegBin && fs.existsSync(ffmpegBin)) {
  const filters = spawnSync(ffmpegBin, ['-hide_banner', '-filters'], { encoding: 'utf8' }).stdout ?? '';
  const encoders = spawnSync(ffmpegBin, ['-hide_banner', '-encoders'], { encoding: 'utf8' }).stdout ?? '';
  const need = ['vidstabdetect', 'vidstabtransform', 'subtitles', 'signalstats', 'loudnorm', 'sidechaincompress', 'dynaudnorm', 'alimiter', 'amix', 'afade', 'overlay', 'scale', 'crop', 'eq'];
  const missing = need.filter((f) => !new RegExp(`^\\s*\\S+\\s+${f}\\s`, 'm').test(filters));
  check(`ffmpeg has the video filters${missing.length ? ` (missing: ${missing.join(', ')})` : ''}`, !missing.length);
  check('ffmpeg has the H.264 encoder (libx264)', /\blibx264\b/.test(encoders));
}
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
