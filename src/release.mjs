// Where editors install from (ADR 0026): the cirg.tgz file attached to each GitHub Release by the Tag release workflow.
// One download of only what ships (no git clone of the whole repo, no Git needed), pinned to a version.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const REPO_SLUG = 'reziSaktiva/cirg-skills-package';
export const ASSET = 'cirg.tgz';
export const releaseUrl = (version) => `https://github.com/${REPO_SLUG}/releases/download/v${String(version).replace(/^v/, '')}/${ASSET}`;
// What the setup guide installs first; init then pins package.json to the exact version it got.
export const LATEST_URL = `https://github.com/${REPO_SLUG}/releases/latest/download/${ASSET}`;

const PKG_FILE = fileURLToPath(new URL('../package.json', import.meta.url));
export const ownVersion = () => JSON.parse(fs.readFileSync(PKG_FILE, 'utf8')).version;

// 1 when a is newer than b, -1 when older, 0 when the same (x.y.z only; anything else counts as 0.0.0).
export function compareVersions(a, b) {
  const parts = (v) => (String(v).replace(/^v/, '').match(/^(\d+)\.(\d+)\.(\d+)/) ?? [0, 0, 0, 0]).slice(1).map(Number);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1;
  return 0;
}

// The newest release that has the install file: { version, url } or null when it cannot be told (offline, rate limit).
export async function latestRelease({ fetchImpl = fetch } = {}) {
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${REPO_SLUG}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'cirg-cli' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const r = await res.json();
    if (!r?.tag_name || !r.assets?.some((a) => a.name === ASSET)) return null;
    return { version: r.tag_name.replace(/^v/, ''), url: releaseUrl(r.tag_name) };
  } catch { return null; }
}
