// Make AHREFS_MCP_KEY visible to agents that cannot read .env (Cursor, Codex, Gemini CLI, OpenCode), so the editor never types setx or launchctl.
// The value never goes on a command line (where other processes could see it): it is passed to a child process through its environment.
//   Windows: a user environment variable (HKCU\Environment), read by every app started after it is set.
//   macOS:   launchctl setenv now (apps opened from the Dock), a LaunchAgent that repeats it at login from .env,
//            and a block in ~/.zprofile that reads it from .env for agents started in a terminal.
//   Linux:   a block in ~/.profile that reads it from .env (best effort).
// On macOS and Linux the key stays only in .env: the login items read it from there, so a new key works after the next login.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const ENV_NAME = 'AHREFS_MCP_KEY';
const BEGIN = '# cirg:begin (Ahrefs MCP key for AI agents, read from .env)';
const END = '# cirg:end';
const LAUNCH_AGENT = 'com.cookitrealgood.cirg-env.plist';

// Single-quote for sh: the only character that needs care is ' itself.
const shQuote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// sh that prints the key from this .env (last assignment wins; quotes, carriage returns and spaces removed, which a key never has).
// Plain POSIX sed and tr octal escapes, so it works with both macOS (BSD) and GNU tools.
export const readKeySh = (envFile) => `sed -n 's/^[[:space:]]*${ENV_NAME}[[:space:]]*=//p' ${shQuote(envFile)} | tail -n 1 | tr -d '\\042\\047\\015\\040\\011'`;

export function profileBlock(envFile) {
  return `${BEGIN}\nif [ -f ${shQuote(envFile)} ]; then export ${ENV_NAME}="$(${readKeySh(envFile)})"; fi\n${END}\n`;
}

// Put our block in a shell profile, replacing an earlier one (another work folder) and keeping everything else.
export function writeProfileBlock(file, envFile) {
  const block = profileBlock(envFile);
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const i = text.indexOf(BEGIN);
  const j = text.indexOf(END, i);
  const next = i !== -1 && j > i
    ? text.slice(0, i) + block + text.slice(j + END.length).replace(/^\r?\n/, '')
    : text + (text && !text.endsWith('\n') ? '\n' : '') + (text ? '\n' : '') + block;
  if (next === text) return 'unchanged';
  fs.writeFileSync(file, next);
  return text ? 'updated' : 'created';
}

export function removeProfileBlock(file) {
  if (!fs.existsSync(file)) return false;
  const text = fs.readFileSync(file, 'utf8');
  const i = text.indexOf(BEGIN);
  const j = text.indexOf(END, i);
  if (i === -1 || j < i) return false;
  fs.writeFileSync(file, text.slice(0, i).replace(/\n\n$/, '\n') + text.slice(j + END.length).replace(/^\r?\n/, ''));
  return true;
}

export function launchAgentPlist(envFile) {
  const script = `launchctl setenv ${ENV_NAME} "$(${readKeySh(envFile)})"`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${LAUNCH_AGENT.replace(/\.plist$/, '')}</string>
  <key>ProgramArguments</key>
  <array><string>/bin/sh</string><string>-c</string><string>${xml(script)}</string></array>
  <key>RunAtLoad</key><true/>
</dict>
</plist>
`;
}

// Set the key for agents from .env. Returns { ok, done: [what was set], reason? }.
export function setAgentEnv(cwd, key, { platform = process.platform, home = os.homedir(), spawn = spawnSync } = {}) {
  if (!key) return { ok: false, done: [], reason: `${ENV_NAME} is not in .env yet.` };
  const envFile = path.resolve(cwd, '.env');
  const childEnv = { ...process.env, CIRG_VALUE: key };
  if (platform === 'win32') {
    const r = spawn('powershell', ['-NoProfile', '-NonInteractive', '-Command', `[Environment]::SetEnvironmentVariable('${ENV_NAME}', $env:CIRG_VALUE, 'User')`], { env: childEnv, stdio: 'ignore' });
    return r.status === 0 ? { ok: true, done: ['Windows user environment variable'] } : { ok: false, done: [], reason: 'Windows did not accept the environment variable.' };
  }
  const done = [];
  if (platform === 'darwin') {
    const r = spawn('/bin/sh', ['-c', `launchctl setenv ${ENV_NAME} "$CIRG_VALUE"`], { env: childEnv, stdio: 'ignore' });
    if (r.status !== 0) return { ok: false, done, reason: 'macOS did not accept launchctl setenv.' };
    done.push('apps opened from now on');
    const dir = path.join(home, 'Library', 'LaunchAgents');
    fs.mkdirSync(dir, { recursive: true });
    const plist = path.join(dir, LAUNCH_AGENT);
    fs.writeFileSync(plist, launchAgentPlist(envFile));
    // Load it now (replacing an earlier copy); a failure is fine, it still loads at the next login.
    spawn('/bin/sh', ['-c', 'launchctl bootout "gui/$(id -u)" "$CIRG_PLIST" 2>/dev/null; launchctl bootstrap "gui/$(id -u)" "$CIRG_PLIST"'], { env: { ...childEnv, CIRG_PLIST: plist }, stdio: 'ignore' });
    done.push('after each login');
    writeProfileBlock(path.join(home, '.zprofile'), envFile);
    done.push('agents started in a terminal (~/.zprofile)');
    return { ok: true, done };
  }
  for (const f of linuxProfiles(home)) writeProfileBlock(f, envFile);
  done.push('agents started after your next login (~/.profile, and ~/.bash_profile if you have one); log out and in again');
  return { ok: true, done };
}

// bash ignores ~/.profile when ~/.bash_profile exists, so write both then.
const linuxProfiles = (home) => [path.join(home, '.profile'), ...(fs.existsSync(path.join(home, '.bash_profile')) ? [path.join(home, '.bash_profile')] : [])];

export function removeAgentEnv({ platform = process.platform, home = os.homedir(), spawn = spawnSync } = {}) {
  if (platform === 'win32') {
    spawn('powershell', ['-NoProfile', '-NonInteractive', '-Command', `[Environment]::SetEnvironmentVariable('${ENV_NAME}', $null, 'User')`], { stdio: 'ignore' });
    return;
  }
  if (platform === 'darwin') {
    spawn('launchctl', ['unsetenv', ENV_NAME], { stdio: 'ignore' });
    const plist = path.join(home, 'Library', 'LaunchAgents', LAUNCH_AGENT);
    spawn('/bin/sh', ['-c', 'launchctl bootout "gui/$(id -u)" "$CIRG_PLIST"'], { env: { ...process.env, CIRG_PLIST: plist }, stdio: 'ignore' });
    fs.rmSync(plist, { force: true });
    removeProfileBlock(path.join(home, '.zprofile'));
    return;
  }
  for (const f of linuxProfiles(home)) removeProfileBlock(f);
}
