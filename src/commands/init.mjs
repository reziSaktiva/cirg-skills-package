import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { ensureGitignore } from '../env.mjs';
import { installAgentFiles } from '../agent-files.mjs';
import { installAhrefsMcpFor } from './mcp.mjs';
import { LOG_SKILLS, ensureLog } from './log.mjs';

const SKILLS_DIR = fileURLToPath(new URL('../../skills', import.meta.url));
// Every agent reads the same SKILL.md format; only the folder differs.
// `agents` is the shared folder several tools read (Codex, Gemini CLI, Copilot, Cursor, OpenCode).
export const TARGETS = {
  claude: '.claude/skills',
  agents: '.agents/skills',
  cursor: '.cursor/skills',
  gemini: '.gemini/skills',
  copilot: '.github/skills',
  windsurf: '.windsurf/skills',
  opencode: '.opencode/skills',
};
// Marker folders that tell us which agents the user already works with.
const DETECT = { claude: '.claude', cursor: '.cursor', gemini: '.gemini', windsurf: '.windsurf', opencode: '.opencode', agents: '.agents', copilot: '.github/skills' };

// --agent accepts: auto (default), all, or a comma list such as claude,cursor.
export function resolveAgents(cwd, agent = 'auto') {
  if (agent === 'all') return Object.keys(TARGETS);
  if (agent === 'auto') {
    const found = Object.keys(DETECT).filter((k) => fs.existsSync(path.join(cwd, DETECT[k])));
    return found.length ? found : ['claude'];
  }
  const list = agent.split(',').map((a) => a.trim()).filter(Boolean);
  const bad = list.filter((a) => !TARGETS[a]);
  if (bad.length || !list.length) throw new Error(`Unknown --agent "${bad.join(',') || agent}". Use auto, all or any of: ${Object.keys(TARGETS).join(', ')}.`);
  return list;
}
// Keep Claude's Read tool away from the secrets file. A person can still open it; this only stops the agent reading it by habit.
export function installEnvDeny(cwd) {
  const file = path.join(cwd, '.claude', 'settings.json');
  let settings = {};
  const existed = fs.existsSync(file);
  if (existed) {
    try { settings = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch { return 'skipped'; }
  }
  if (settings.permissions != null && typeof settings.permissions !== 'object') return 'skipped';
  const deny = (settings.permissions ??= {}).deny ??= [];
  if (!Array.isArray(deny)) return 'skipped';
  // Claude only: these rules block its Read tool and plain `cat`/`grep` on .env through Bash; other agents have no such rule.
  const missing = ['Read(./.env)', 'Bash(cat .env*)', 'Bash(grep * .env*)'].filter((r) => !deny.includes(r));
  if (!missing.length) return 'unchanged';
  deny.push(...missing);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(settings, null, 2) + '\n');
  return existed ? 'updated' : 'created';
}

export const IGNORED = ['.env', 'reference/', 'footage/', 'projects/', 'output/', '/fonts/', '/logs/', 'node_modules/'];
const PKG_DIR = fileURLToPath(new URL('../..', import.meta.url));
// npm puts the local `cirg` binary on the PATH inside scripts, so no npx is needed.
// npm swallows flags unless they come after `--`: `npm run cirg:images -- apply <plan> --only=cover`.
export const CIRG_SCRIPTS = {
  'cirg:auth': 'cirg auth',
  'cirg:check': 'cirg check',
  'cirg:doctor': 'cirg doctor',
  'cirg:references': 'cirg references',
  'cirg:keywords': 'cirg keywords',
  'cirg:mcp': 'cirg mcp',
  'cirg:images': 'cirg images',
  'cirg:video': 'cirg video',
  'cirg:wp': 'cirg wp',
  'cirg:log': 'cirg log',
};

const REPO = 'git+https://github.com/reziSaktiva/cirg-skills-package.git';

// Install this CLI into the working folder and add the `cirg:*` scripts, so skills run `npm run cirg:<command>` instantly,
// without npx re-resolving the git tag on every call.
export function installCli(cwd, { spec = process.env.CIRG_SPEC, spawn = spawnSync } = {}) {
  if (path.resolve(cwd) === path.resolve(PKG_DIR)) return { skipped: true };
  const target = spec || REPO; // default branch = latest release, same as the install command
  const pkgFile = path.join(cwd, 'package.json');
  let pkg = { name: 'cirg-work', private: true };
  let indent = 2;
  if (fs.existsSync(pkgFile)) {
    const raw = fs.readFileSync(pkgFile, 'utf8');
    try {
      pkg = JSON.parse(raw.replace(/^\uFEFF/, ''));
    } catch {
      console.error('\nThe package.json in this folder is not valid JSON, so the cirg commands could not be added. Fix or delete that file, then run the install command again.');
      return { ok: false, target };
    }
    indent = raw.match(/^([ \t]+)"/m)?.[1] ?? 2;
  }
  // Admins and skills run `npm run cirg:<command>`; never replace a script the folder already has.
  pkg.scripts = { ...CIRG_SCRIPTS, ...pkg.scripts };
  fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, indent) + '\n');
  const r = spawn('npm', ['install', '--save-dev', '--no-audit', '--no-fund', target], { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
  return { ok: r.status === 0, target };
}

// Skills that were renamed or removed: an upgrade deletes their old folders so the agent never sees two skills for one job.
export const RETIRED_SKILLS = ['cirg-recipe-draft'];

// Interactive installs let the `skills` tool pick the agent folders, so look in every hidden folder for old copies.
export function removeRetiredSkills(cwd) {
  for (const d of fs.readdirSync(cwd, { withFileTypes: true })) {
    if (!d.isDirectory() || !d.name.startsWith('.')) continue;
    for (const old of RETIRED_SKILLS) fs.rmSync(path.join(cwd, d.name, 'skills', old), { recursive: true, force: true });
  }
}

export function installSkills(cwd, agent = 'auto') {
  const targets = resolveAgents(cwd, agent).map((a) => TARGETS[a]);
  const names = fs.readdirSync(SKILLS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  for (const t of targets) {
    for (const old of RETIRED_SKILLS) fs.rmSync(path.join(cwd, t, old), { recursive: true, force: true });
    for (const name of names) {
      const dest = path.join(cwd, t, name);
      fs.rmSync(dest, { recursive: true, force: true });
      fs.cpSync(path.join(SKILLS_DIR, name), dest, { recursive: true });
    }
  }
  return { names, targets };
}

// The `skills` CLI shows an interactive "which agents?" picker. Pinned to a tested version.
const SKILLS_CLI = 'skills@1.10.1';
// Quote a path for cmd.exe (shell:true on Windows) so folders with spaces stay one argument.
export const shellArg = (p, platform = process.platform) => (platform === 'win32' ? `"${p}"` : p);

export function installSkillsInteractive(cwd, { spawn = spawnSync, platform = process.platform } = {}) {
  const lock = path.join(cwd, 'skills-lock.json');
  const hadLock = fs.existsSync(lock);
  const r = spawn('npx', ['-y', SKILLS_CLI, 'add', shellArg(PKG_DIR, platform), '--skill', '*', '--copy'], { cwd, stdio: 'inherit', shell: platform === 'win32' });
  // The lock it writes points at this temporary package folder, so drop it if we created it.
  if (!hadLock) fs.rmSync(lock, { force: true });
  return r.status === 0;
}

// True when at least one agent folder (.something/skills/cirg-setup) now has the skills.
export function skillsInstalled(cwd) {
  return fs.readdirSync(cwd, { withFileTypes: true }).some((d) => d.isDirectory() && d.name.startsWith('.')
    && fs.existsSync(path.join(cwd, d.name, 'skills', 'cirg-setup', 'SKILL.md')));
}

// Put the credentials template next to the user's work so the README's manual steps work.
export function copyEnvExample(cwd) {
  const dest = path.join(cwd, '.env.example');
  const src = path.join(PKG_DIR, '.env.example');
  if (path.resolve(cwd) === path.resolve(PKG_DIR) || fs.existsSync(dest) || !fs.existsSync(src)) return false;
  fs.copyFileSync(src, dest);
  return true;
}

// Guides for editors: ours, so they are refreshed on every run (unlike .env.example).
export function copyGuides(cwd) {
  const src = path.join(PKG_DIR, 'guides');
  if (path.resolve(cwd) === path.resolve(PKG_DIR) || !fs.existsSync(src)) return false;
  // AGENT-SETUP.md is for the first install only (fetched from GitHub), not for the work folder.
  fs.cpSync(src, path.join(cwd, 'guides'), { recursive: true, filter: (f) => path.basename(f) !== 'AGENT-SETUP.md' });
  return true;
}

// The work folders (ADR 0023): footage/ (raw, only read), projects/ (working files) and output/ (finished work).
// footage/ and output/ get a README so editors see what goes where; output/README.md is built from each skill's
// output-README.md. Never overwrites a README that is already there.
export const OUTPUT_SKILLS = ['cirg-keyword-research', 'cirg-create-recipe-draft', 'cirg-image-edit', 'cirg-create-short-videos'];

const OUTPUT_INTRO = `# Your work

Everything the skills make is kept per recipe. The recipe folder is named after the focus keyword, like \`air-fryer-garlic-bread\`, and has the same name in all three places:

- \`footage/<recipe>/\`: your raw photos, clips and voice-over. The tools only read them.
- \`projects/<recipe>/\`: the agent's working files (plans, the draft). They change as you ask for edits.
- \`output/<recipe>/\`: the finished work. Images and videos keep every version in \`v-1\`, \`v-2\`, ... folders; the highest number is the newest.

Nothing here is uploaded by itself.

`;

const FOOTAGE_README = `# Footage

Put the raw material for each recipe in its own folder here, named after the focus keyword:

\`\`\`
footage/air-fryer-garlic-bread/
  photo-1.jpg, photo-2.jpg ...   the photos for the images
  side/                          clips from the side camera
  top/                           clips from the top camera
  voiceover.m4a                  the recorded voice-over for the story (optional)
\`\`\`

The tools only read this folder: nothing in it is ever changed, moved or deleted. Finished work goes to \`output/\`.
`;

export function createWorkFolders(cwd) {
  const made = [];
  if (path.resolve(cwd) === path.resolve(PKG_DIR)) return made;
  fs.mkdirSync(path.join(cwd, 'projects'), { recursive: true });
  const footage = path.join(cwd, 'footage', 'README.md');
  if (!fs.existsSync(footage)) {
    fs.mkdirSync(path.dirname(footage), { recursive: true });
    fs.writeFileSync(footage, FOOTAGE_README);
    made.push('footage/');
  }
  const output = path.join(cwd, 'output', 'README.md');
  if (!fs.existsSync(output)) {
    const sections = OUTPUT_SKILLS.map((s) => path.join(SKILLS_DIR, s, 'output-README.md')).filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, 'utf8').trim());
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, OUTPUT_INTRO + sections.join('\n\n') + '\n');
    made.push('output/');
  }
  return made;
}

// Each skill keeps a run log in logs/<skill>/log.md. Only the folder and the empty table are made here; rows come from `cirg log`.
export function createLogFolders(cwd) {
  const made = [];
  if (path.resolve(cwd) === path.resolve(PKG_DIR)) return made;
  for (const skill of LOG_SKILLS) if (ensureLog(cwd, skill)) made.push(`logs/${skill}/`);
  return made;
}

export default async function init({ flags, cwd }) {
  let names, targets;
  if (!flags.agent && process.stdin.isTTY && process.stdout.isTTY) {
    if (!installSkillsInteractive(cwd)) {
      console.error('\nCould not install the skills. Check your internet, then run the same install command again.');
      return 1;
    }
    if (!skillsInstalled(cwd)) {
      console.error('\nNo agent was selected, so no skills were installed. Run the same install command again and press space to select at least one agent, then Enter.');
      return 1;
    }
    removeRetiredSkills(cwd);
    names = fs.readdirSync(SKILLS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    targets = ['the agent folders you chose'];
  } else {
    ({ names, targets } = installSkills(cwd, flags.agent || 'auto'));
  }
  // Interactive picker: use the folders it installed into, not every agent folder that already exists.
  const interactive = !flags.agent && process.stdin.isTTY && process.stdout.isTTY;
  const chosen = interactive
    ? Object.keys(TARGETS).filter((a) => fs.existsSync(path.join(cwd, TARGETS[a], 'cirg-setup', 'SKILL.md')))
    : resolveAgents(cwd, flags.agent || 'auto');
  const agentFiles = installAgentFiles(cwd, chosen);
  const denied = chosen.includes('claude') && path.resolve(cwd) !== PKG_DIR ? installEnvDeny(cwd) : null;
  const own = path.resolve(cwd) !== PKG_DIR;
  const mcpDone = own ? installAhrefsMcpFor(cwd, chosen).filter((m) => m.result === 'created' || m.result === 'updated') : [];
  const envCopied = copyEnvExample(cwd);
  const guidesCopied = copyGuides(cwd);
  const workFolders = createWorkFolders(cwd);
  createLogFolders(cwd);
  const added = ensureGitignore(cwd, IGNORED);
  if (!flags['no-install']) {
    console.log('\nInstalling the cirg tool into this folder (one time, can take a minute)...');
    const r = installCli(cwd);
    if (r.ok === false) {
      console.error('\nCould not install the cirg tool. Check your internet connection and that Git is installed, then run the same install command again.');
      return 1;
    }
  }
  console.log(`Installed ${names.length} skills into ${targets.join(' and ')}:`);
  for (const n of names) console.log(`  - ${n}`);
  if (agentFiles.length) console.log(`Agent instructions: ${agentFiles.map(([f, how]) => `${f} (${how})`).join(', ')}.`);
  if (denied === 'created' || denied === 'updated') console.log('Added a Claude rule (.claude/settings.json) that stops the agent reading .env.');
  const mcpSkipped = own ? installAhrefsMcpFor(cwd, chosen).filter((m) => m.result === 'skipped') : [];
  if (mcpSkipped.length) console.log(`Could not add the Ahrefs MCP to ${mcpSkipped.map((m) => m.file).join(', ')} (the file is not plain JSON or has its own MCP layout). Add it by hand: guides/START-HERE.md.`);
  if (mcpDone.length) console.log(`Added the Ahrefs MCP to ${mcpDone.map((m) => m.file).join(', ')}.`);
  if (mcpDone.some((m) => m.env)) console.log('Some of these agents cannot read .env: set AHREFS_MCP_KEY as an environment variable too (guides/START-HERE.md).');
  if (guidesCopied) console.log('Added guides/ (start with guides/START-HERE.md).');
  if (workFolders.length) console.log(`Added ${workFolders.join(' and ')} with a README (put raw photos and clips in footage/<recipe>/; finished work goes to output/).`);
  if (envCopied) console.log('Added .env.example (the credentials template; the cirg-setup skill fills .env for you).');
  if (added.length) console.log(`Added to .gitignore: ${added.join(', ')}`);
  console.log('\nNext: open this folder in your AI agent (Claude Code, Cursor, Codex, Gemini CLI, Copilot, Windsurf, OpenCode) and ask for a keyword research run or a recipe draft.');
  console.log('Check what is ready at any time with: npm run cirg:doctor (a skill will also tell you if a credential is missing; to connect accounts, ask your agent to set you up).');
  return 0;
}
