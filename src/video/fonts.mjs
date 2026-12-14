// The team's video fonts are licensed, so they are never committed or shipped: the editor puts the files in
// fonts/ in the work folder (gitignored). Each caption role looks for its font there and falls back to the
// bundled Khula Bold, saying which font is missing. See skills/cirg-create-short-videos/references/fonts.md.
import fs from 'node:fs';
import path from 'node:path';

export const FONTS_DIR = 'fonts';
export const FALLBACK = { family: 'Khula', weight: 700 };

// role -> the CapCut font name and how to find its file (first preferred match wins).
export const FONT_ROLES = {
  title: { font: 'Montra Regular', use: 'part titles and the verb above a label', match: /montra/i, prefer: [/regular/i, /personal/i] },
  label: { font: 'SF Pro', use: 'ingredient labels', match: /^sf[-_ ]?pro/i, prefer: [/display.*semibold/i, /semibold/i, /display.*medium/i, /medium/i, /bold/i] },
  subtitle: { font: 'ZY Resolve', use: 'story subtitles', match: /resolve/i, prefer: [] },
};

const FONT_FILE = /\.(otf|ttf)$/i;

function pick(files, role) {
  const hits = files.filter((f) => role.match.test(f));
  for (const p of role.prefer) { const f = hits.find((h) => p.test(h)); if (f) return f; }
  return hits.sort()[0] ?? null;
}

/** { title, label, subtitle: { family, weight }, missing: [{ role, font, use }] } for the work folder. */
export function captionFonts(cwd) {
  const dir = path.join(cwd, FONTS_DIR);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => FONT_FILE.test(f)) : [];
  const out = { missing: [] };
  for (const [name, role] of Object.entries(FONT_ROLES)) {
    const file = pick(files, role);
    if (file) out[name] = { family: path.join(dir, file), weight: 400 };
    else { out[name] = FALLBACK; out.missing.push({ role: name, font: role.font, use: role.use }); }
  }
  return out;
}
