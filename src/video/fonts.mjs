// The team's video fonts. Each caption role looks for its font in fonts/ in the work folder (gitignored, so a
// computer can use its own copy), then in the skill's assets/fonts/ (shipped with the package), and falls back to
// the bundled Khula Bold, saying which font is missing. See references/fonts.md in the skill.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FONTS_DIR = 'fonts';
export const ASSET_FONTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/cirg-create-short-videos/assets/fonts');
export const FALLBACK = { family: 'Khula', weight: 700 };

// role -> the CapCut font name and how to find its file (first preferred match wins).
export const FONT_ROLES = {
  title: { font: 'Montra Regular', use: 'part titles and the verb above a label', match: /montra/i, prefer: [/regular/i, /personal/i] },
  label: { font: 'SF Pro', use: 'ingredient labels', match: /^sf[-_ ]?pro/i, prefer: [/text.*medium/i, /medium/i, /semibold/i, /bold/i] },
  // ZY Resolve (the CapCut original) wins when its file is added; Google Sans Flex ExtraBold is the bundled stand-in.
  subtitle: { font: 'Google Sans Flex ExtraBold', use: 'story subtitles', match: /resolve|google.?sans.?flex/i, prefer: [/resolve/i, /extrabold/i] },
};

const FONT_FILE = /\.(otf|ttf)$/i;

function pick(files, role) {
  const hits = files.filter((f) => role.match.test(f));
  for (const p of role.prefer) { const f = hits.find((h) => p.test(h)); if (f) return f; }
  return hits.sort()[0] ?? null;
}

const fontFiles = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => FONT_FILE.test(f)) : []);

/**
 * { title, label, subtitle: { family, weight }, missing: [{ role, font, use }] } for the work folder.
 * The work folder's fonts/ wins over the skill's assets/fonts/ (assetsDir; CIRG_FONTS_DIR or the option points it elsewhere, for tests).
 */
export function captionFonts(cwd, { assetsDir = process.env.CIRG_FONTS_DIR || ASSET_FONTS } = {}) {
  const dirs = [path.join(cwd, FONTS_DIR), assetsDir];
  const out = { missing: [] };
  for (const [name, role] of Object.entries(FONT_ROLES)) {
    let found = null;
    for (const dir of dirs) { const file = pick(fontFiles(dir), role); if (file) { found = path.join(dir, file); break; } }
    if (found) out[name] = { family: found, weight: 400 };
    else { out[name] = FALLBACK; out.missing.push({ role: name, font: role.font, use: role.use }); }
  }
  return out;
}
