// The Cook It Real Good logo, pinned to the top-right corner of every video. The brand file is black and orange; on
// video the black "Cook It" turns white with a soft shadow so it reads over the dark air fryer as well as the counter.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { OUTPUTS } from './plan.mjs';

export const LOGO_FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/cirg-image-edit/assets/logo/cirg-logo.svg');

// Size and place in px of the 1080x1920 frame (an output with its own `logo`, the full video's, gives others), measured from the team's published Shrimp Fried Rice reel: the logo sits
// high in the top-right corner, 65px from the right edge and 61px from the top.
export const LOGO = { width: 231, right: 65, top: 61, shadowBlur: 6, shadowOpacity: 0.55 };

/** The logo as a PNG with its shadow, and where it goes in `frame` (an output's size; default the reel's): { png, left, top }. */
export async function renderLogo(frame = OUTPUTS.reel) {
  const at = { ...LOGO, ...frame.logo };
  const svg = fs.readFileSync(LOGO_FILE, 'utf8').replace(/fill="black"/g, 'fill="#FFFFFF"');
  const pad = LOGO.shadowBlur * 3;
  const mark = await sharp(Buffer.from(svg), { density: 600 }).resize({ width: at.width }).png().toBuffer({ resolveWithObject: true });
  const { width, height } = mark.info;
  const alpha = await sharp(mark.data).extractChannel('alpha').toBuffer();
  const shadow = await sharp({ create: { width, height, channels: 3, background: '#000000' } })
    .joinChannel(alpha).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .blur(LOGO.shadowBlur).ensureAlpha().linear([1, 1, 1, LOGO.shadowOpacity], [0, 0, 0, 0]).png().toBuffer();
  const png = await sharp(shadow).composite([{ input: mark.data, left: pad, top: pad }]).png().toBuffer();
  return { png, left: frame.width - at.right - width - pad, top: at.top - pad };
}
