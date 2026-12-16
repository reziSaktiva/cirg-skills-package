import fs from 'node:fs';
import path from 'node:path';

export function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}

export function loadEnv(cwd) {
  const file = path.join(cwd, '.env');
  const fromFile = fs.existsSync(file) ? parseEnv(fs.readFileSync(file, 'utf8')) : {};
  // Real environment variables win over the file.
  return { ...fromFile, ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k in fromFile || /^(NOTION|AHREFS|WP|ELEVENLABS|FISH_AUDIO)_|^VOICE_TOOL$/.test(k))) };
}

function format(v) {
  return /[\s#"']/.test(v) ? JSON.stringify(v) : v;
}

// Update or append the given variables, keeping every other line as it was.
export function writeEnvVars(cwd, vars) {
  const file = path.join(cwd, '.env');
  const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split(/\r?\n/) : [];
  const pending = new Map(Object.entries(vars));
  const next = lines.map((line) => {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=/);
    if (m && pending.has(m[1])) {
      const v = pending.get(m[1]);
      pending.delete(m[1]);
      return `${m[1]}=${format(v)}`;
    }
    return line;
  });
  while (next.length && next[next.length - 1] === '') next.pop();
  for (const [k, v] of pending) next.push(`${k}=${format(v)}`);
  // Write a temp file next to .env, then rename it over .env, so a crash or a read in between never sees half a file.
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, next.join('\n') + '\n', { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, file);
}

// Make sure the given entries are ignored by git in the working folder.
export function ensureGitignore(cwd, entries) {
  const file = path.join(cwd, '.gitignore');
  const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const have = new Set(existing.split(/\r?\n/).map((l) => l.trim().replace(/^\//, '').replace(/\/$/, '')));
  const missing = entries.filter((e) => !have.has(e.replace(/\/$/, '')));
  if (!missing.length) return [];
  const sep = existing && !existing.endsWith('\n') ? '\n' : '';
  fs.writeFileSync(file, existing + sep + missing.join('\n') + '\n');
  return missing;
}
