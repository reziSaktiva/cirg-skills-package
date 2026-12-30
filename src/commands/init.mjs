import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { ensureGitignore } from '../env.mjs';
import { installAgentFiles } from '../agent-files.mjs';
import { installAhrefsMcpFor, installNotionMcpFor, installBufferMcpFor } from './mcp.mjs';
import { LOG_SKILLS, ensureLog } from './log.mjs';
import { readAgents, readChosen, writeConfig } from '../chosen.mjs';
import { releaseUrl, LATEST_URL, ownVersion } from '../release.mjs';

const SKILLS_DIR = fileURLToPath(new URL('../../skills', import.meta.url));
// Every agent reads the same SKILL.md format (ADR 0024). Two folders reach them all, and only the one the chosen platform reads is
// written (ADR 0033): `.agents/skills` is read by Codex, Cursor, Gemini CLI, Copilot, OpenCode, Amp and Windsurf; Claude Code reads only `.claude/skills`.
export const SKILL_DIRS = ['.agents/skills', '.claude/skills'];
export const skillDirsFor = (agents) => SKILL_DIRS.filter((d) => agents.some((a) => (a === 'claude') === (d === '.claude/skills')));
// Folders earlier versions also copied the skills into. `init` removes our skills from them so no agent lists a skill twice.
export const LEGACY_SKILL_DIRS = ['.cursor/skills', '.gemini/skills', '.github/skills', '.windsurf/skills', '.opencode/skills'];

// The agent names --agent accepts. They no longer pick skill folders; they pick the rules file and the Ahrefs MCP config.
export const AGENTS = ['claude', 'codex', 'cursor', 'gemini', 'copilot', 'windsurf', 'opencode', 'amp'];
// "other": a tool not in the list. It gets only AGENTS.md and the shared skill folder, none of any tool-specific files.
export const OTHER = 'other';
export const PLATFORM_QUESTION = 'Which AI coding tool do you use? Nothing was written. Ask the editor to choose (more than one is allowed), with "other" last: Claude Code, Codex, Cursor, Gemini, Copilot, Windsurf, OpenCode, Amp or other. Then run init again with --agent <names> (for example --agent codex, or --agent other).';
// Other names people use for the same agent. `agents` is the old name for Codex and the shared folder.
export const AGENT_ALIASES = { agents: 'codex', 'claude-code': 'claude', vscode: 'copilot', 'github-copilot': 'copilot', devin: 'windsurf', 'gemini-cli': 'gemini' };
// Marker files and folders that tell us which agents the user already works with.
// Not `.claude` or `.agents` on their own: init always creates them for the skills.
const DETECT = { claude: ['CLAUDE.md', '.claude/settings.json', '.claude/settings.local.json', '.mcp.json'], codex: ['.codex'], cursor: ['.cursor'], gemini: ['.gemini', 'GEMINI.md'], copilot: ['.github/copilot-instructions.md', '.vscode'], windsurf: ['.windsurf', '.devin'], opencode: ['.opencode', 'opencode.json'], amp: ['.amp'] };

// --agent accepts: auto (default), all, other, or a comma list of agent names such as claude,cursor.
export function resolveAgents(cwd, agent = 'auto') {
  if (agent === 'all') return [...AGENTS];
  if (agent === 'auto') {
    const found = AGENTS.filter((a) => DETECT[a].some((m) => fs.existsSync(path.join(cwd, m))));
    if (!found.length) throw new Error(PLATFORM_QUESTION); // never a silent Claude default (ADR 0033)
    return found;
  }
  const list = agent.split(',').map((a) => a.trim().toLowerCase()).filter(Boolean).map((a) => AGENT_ALIASES[a] ?? a);
  const bad = list.filter((a) => !AGENTS.includes(a) && a !== OTHER);
  if (bad.length || !list.length) throw new Error(`Unknown --agent "${bad.join(',') || agent}". Use auto, all or any of: ${AGENTS.join(', ')}, ${OTHER}.`);
  return [...new Set(list)];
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

export const IGNORED = ['.env', 'reference/', 'footage/', 'projects/', 'output/', '/fonts/', '/music/', '/logs/', 'node_modules/'];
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
  'cirg:notion': 'cirg notion',
  'cirg:images': 'cirg images',
  'cirg:video': 'cirg video',
  'cirg:posts': 'cirg posts',
  'cirg:assistant': 'cirg assistant',
  'cirg:wp': 'cirg wp',
  'cirg:roundup': 'cirg roundup',
  'cirg:log': 'cirg log',
  'cirg:skills': 'cirg skills',
  'cirg:update': 'cirg update',
};

export const ALLOWED_SCRIPTS = { 'ffmpeg-static': true };
// ffmpeg-static writes ffmpeg (ffmpeg.exe on Windows) next to its index.js.
export const ffmpegPresent = (cwd) => ['ffmpeg', 'ffmpeg.exe'].some((f) => fs.existsSync(path.join(cwd, 'node_modules', 'ffmpeg-static', f)));

// Install this CLI into the working folder and add the `cirg:*` scripts, so skills run `npm run cirg:<command>` instantly.
// The setup guide installs the release file first and runs this local copy, so there is one download (ADR 0026): then this only
// pins package.json to the exact release. Run any other way (npx, an older guide), it installs this version's release file.
// CIRG_SPEC (a git URL, branch or path) overrides the source, for testing unreleased work.
export function installCli(cwd, { spec = process.env.CIRG_SPEC, spawn = spawnSync, pkgDir = PKG_DIR, version = ownVersion() } = {}) {
  if (path.resolve(cwd) === path.resolve(pkgDir)) return { skipped: true };
  const local = path.resolve(pkgDir) === path.resolve(cwd, 'node_modules', 'cirg');
  const target = spec || releaseUrl(version);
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
  // npm 11 is moving to blocking dependency install scripts unless package.json allows them. ffmpeg-static's script downloads
  // the video tool, so allow it by name (any version). An entry the folder already has, even a denial, is kept.
  pkg.allowScripts = { ...ALLOWED_SCRIPTS, ...pkg.allowScripts };
  if (local && !spec) {
    // Already installed here: replace "latest" with the version actually installed, so the folder stays on it until `cirg update`.
    for (const field of ['dependencies', 'devDependencies']) if (pkg[field]?.cirg === LATEST_URL) pkg[field].cirg = target;
  }
  fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, indent) + '\n');
  if (local && !spec) {
    // The first install may have skipped the download (scripts not yet allowed): run it again now that they are.
    if (!fs.existsSync(path.join(cwd, 'node_modules', 'ffmpeg-static')) || ffmpegPresent(cwd)) return { ok: true, target, local };
    spawn('npm', ['rebuild', 'ffmpeg-static'], { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
    return { ok: true, target, local, rebuilt: true };
  }
  console.log('\nInstalling the cirg tool into this folder (one time, can take a minute)...');
  const r = spawn('npm', ['install', '--save-dev', '--no-audit', '--no-fund', target], { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
  return { ok: r.status === 0, target, local };
}

// Skills that were renamed or removed: an upgrade deletes their old folders so the agent never sees two skills for one job.
export const RETIRED_SKILLS = ['cirg-recipe-draft'];

// Remove our skills from every folder they should no longer be in: retired skills everywhere,
// and current ones from the per-agent folders earlier versions used. Skills that are not ours are never touched.
export function removeOldSkillCopies(cwd, names = []) {
  for (const d of fs.readdirSync(cwd, { withFileTypes: true })) {
    if (!d.isDirectory() || !d.name.startsWith('.')) continue;
    for (const old of RETIRED_SKILLS) fs.rmSync(path.join(cwd, d.name, 'skills', old), { recursive: true, force: true });
  }
  return removeOurSkills(cwd, LEGACY_SKILL_DIRS, names);
}

// Remove the named skills (the ones this package ships) from each folder; returns the folders that had any.
// Skills the editor wrote are never touched, and a folder is only removed when it ends up empty.
function removeOurSkills(cwd, dirs, names) {
  const removed = [];
  for (const dir of dirs) {
    const abs = path.join(cwd, dir);
    let found = false;
    for (const name of names) {
      if (!fs.existsSync(path.join(abs, name))) continue;
      fs.rmSync(path.join(abs, name), { recursive: true, force: true });
      found = true;
    }
    if (!found) continue;
    removed.push(dir);
    if (fs.existsSync(abs) && !fs.readdirSync(abs).length) fs.rmdirSync(abs);
  }
  return removed;
}

export function installSkills(cwd, agent = 'auto') {
  const dirs = skillDirsFor(resolveAgents(cwd, agent)); // fail on an unknown or missing platform before touching anything
  const names = fs.readdirSync(SKILLS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  // Also our skills in the shared folder the chosen platform does not read (ADR 0033, re-running init with another platform).
  const removed = [...removeOldSkillCopies(cwd, names), ...removeOurSkills(cwd, SKILL_DIRS.filter((d) => !dirs.includes(d)), names)];
  for (const t of dirs) {
    for (const name of names) {
      const dest = path.join(cwd, t, name);
      fs.rmSync(dest, { recursive: true, force: true });
      fs.cpSync(path.join(SKILLS_DIR, name), dest, { recursive: true });
    }
  }
  return { names, targets: dirs, removed };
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
export const OUTPUT_SKILLS = ['cirg-keyword-research', 'cirg-create-recipe-draft', 'cirg-create-roundup-draft', 'cirg-image-edit', 'cirg-create-short-videos', 'cirg-create-full-videos'];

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
  steps/                         your photos of the cooking steps, for the article (optional)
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
  // PKG_DIR ends with a separator, so compare resolved paths. Installing into the package's own repo would mix shipped skills with the dev ones.
  const own = path.resolve(cwd) !== path.resolve(PKG_DIR);
  if (!own) {
    console.error('This is the cirg package itself. Run init in your own work folder instead.');
    return 1;
  }
  // No menu: the agent passes --agent with its own name; without it, init uses the agents already set up here (or stops and asks which tool).
  let chosen;
  try { chosen = resolveAgents(cwd, flags.agent || 'auto'); } catch (e) { console.error(e.message); return 1; }
  const { names, targets, removed } = installSkills(cwd, flags.agent || 'auto');
  // Remember every agent set up here, so the doctor checks each one's Ahrefs config.
  writeConfig(cwd, { agents: [...new Set([...(readAgents(cwd) ?? []), ...chosen])] });
  const agentFiles = installAgentFiles(cwd, chosen);
  const denied = chosen.includes('claude') ? installEnvDeny(cwd) : null;
  const mcpDone = installAhrefsMcpFor(cwd, chosen).filter((m) => m.result === 'created' || m.result === 'updated');
  const notionDone = installNotionMcpFor(cwd, chosen).filter((m) => m.result === 'created' || m.result === 'updated');
  // Buffer's server only with the posts job (ADR 0030). Nothing chosen yet is not a yes: `cirg skills choose` adds it when posts is chosen.
  const bufferDone = readChosen(cwd)?.includes('cirg-schedule-posts')
    ? installBufferMcpFor(cwd, chosen).filter((m) => m.result === 'created' || m.result === 'updated') : [];
  const envCopied = copyEnvExample(cwd);
  const guidesCopied = copyGuides(cwd);
  const workFolders = createWorkFolders(cwd);
  createLogFolders(cwd);
  const added = ensureGitignore(cwd, IGNORED);
  if (!flags['no-install']) {
    const r = installCli(cwd);
    if (r.ok === false) {
      console.error('\nCould not install the cirg tool. Check your internet connection, then run the same install command again.');
      return 1;
    }
  }
  console.log(`Installed ${names.length} skills into ${targets.join(' and ')} for ${chosen.join(', ')}:`);
  for (const n of names) console.log(`  - ${n}`);
  if (removed.length) console.log(`Removed the old copies in ${removed.join(', ')} (no agent reads them there now).`);
  if (agentFiles.length) console.log(`Agent instructions: ${agentFiles.map(([f, how]) => `${f} (${how})`).join(', ')}.`);
  if (denied === 'created' || denied === 'updated') console.log('Added a Claude rule (.claude/settings.json) that stops the agent reading .env.');
  const mcpSkipped = installAhrefsMcpFor(cwd, chosen).filter((m) => m.result === 'skipped');
  if (mcpSkipped.length) console.log(`Could not add the Ahrefs MCP to ${mcpSkipped.map((m) => m.file).join(', ')} (the file is not plain JSON or has its own MCP layout). Add it by hand: guides/START-HERE.md.`);
  if (mcpDone.length) console.log(`Added the Ahrefs MCP to ${mcpDone.map((m) => m.file).join(', ')}.`);
  if (mcpDone.some((m) => m.env)) console.log('Some of these agents cannot read .env: after the Ahrefs key is saved, the agent runs npm run cirg:mcp -- env (it asks first).');
  if (notionDone.length) console.log(`Added the Notion MCP to ${notionDone.map((m) => m.file).join(', ')} (the editor signs in to Notion once in the agent; no secret).`);
  if (bufferDone.length) console.log(`Added the Buffer MCP to ${bufferDone.map((m) => m.file).join(', ')} for cirg-schedule-posts (the editor signs in to Buffer once in the agent; no secret).`);
  if (guidesCopied) console.log('Added guides/ (start with guides/START-HERE.md).');
  if (workFolders.length) console.log(`Added ${workFolders.join(' and ')} with a README (put raw photos and clips in footage/<recipe>/; finished work goes to output/).`);
  if (envCopied) console.log('Added .env.example (the credentials template; the cirg-setup skill fills .env for you).');
  if (added.length) console.log(`Added to .gitignore: ${added.join(', ')}`);
  console.log('\nNext: open this folder in your AI agent (Claude Code, Cursor, Codex, Gemini CLI, Copilot, Windsurf, OpenCode) and ask for a keyword research run or a recipe draft.');
  console.log('Check what is ready at any time with: npm run cirg:doctor (a skill will also tell you if a credential is missing; to connect accounts, ask your agent to set you up).');
  return 0;
}
