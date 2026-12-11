// The eight output roles. See skills/cirg-image-edit/references/formats.md.
import { splitTitle } from './pattern.mjs';

const URL_TEXT = 'COOKITREALGOOD.COM';
const categoryLine = (r) => `${r.category} Recipe`;

function twoLineTitle(r, ys, maxWidth) {
  const [a, b] = splitTitle(r.title.toUpperCase());
  if (!b) return { 'recipe-title-1': { text: a, y: (ys[0] + ys[1]) / 2, maxWidth }, 'recipe-title-2': '' };
  return { 'recipe-title-1': { text: a, maxWidth }, 'recipe-title-2': { text: b, maxWidth } };
}

export const ROLES = {
  pinterest: {
    width: 1000, height: 1500, photo: 'close-up', pattern: 'pinterest',
    text: (r) => ({ ...twoLineTitle(r, [196, 316], 900), 'category-recipe': categoryLine(r), website: URL_TEXT }),
  },
  'pinterest-hidden': {
    width: 1080, height: 1080, photo: 'close-up', pattern: 'pinterest-hidden',
    text: () => ({ website: URL_TEXT }),
  },
  story: {
    width: 1080, height: 1920, photo: 'close-up', pattern: 'story',
    text: (r) => ({ ...twoLineTitle(r, [249, 366], 960), 'category-recipe': categoryLine(r) }),
  },
  'instagram-post': { width: 1080, height: 1080, photo: 'close-up' },
  'tiktok-cover': {
    width: 1080, height: 1920, photo: 'wide shot', pattern: 'tiktok-cover',
    box: { width: 833, height: 551 }, // centred on the photo
    // Script line: first word of the title (the example shows "Chocolate"), then the rest in caps.
    // A one-word title puts the category line in the script slot.
    text: (r) => {
      const words = (r.tiktokTitle ?? r.title).trim().split(/\s+/);
      const script = words.length > 1 ? words[0] : categoryLine(r);
      const rest = words.length > 1 ? words.slice(1).join(' ') : words[0];
      return {
        'category-recipe': { text: script, maxWidth: 700 },
        'recipe-title': { text: rest.toUpperCase(), maxWidth: 750 },
        'tiktok-line': `${r.seconds ?? 30} SECONDS RECIPE WITH`,
      };
    },
  },
  featured: { width: 1024, height: 683, photo: 'side view' },
  ingredient: { width: 1922, height: 1281, photo: 'flat lay', labels: true },
  cover: {
    width: 720, height: 960, photo: 'close-up', pattern: 'cover',
    text: (r) => ({ ...twoLineTitle(r, [95, 170], 576), 'category-recipe': categoryLine(r), website: URL_TEXT }),
  },
};

export const ROLE_NAMES = Object.keys(ROLES);

// What the editor calls each image. The role names stay inside the plan file and the code.
export const PURPOSE_NAMES = {
  pinterest: 'Pinterest pin',
  'pinterest-hidden': 'Pinterest hidden',
  story: 'Instagram story',
  'instagram-post': 'Instagram post',
  cover: 'Facebook cover',
  'tiktok-cover': 'TikTok cover',
  featured: 'Blog featured',
  ingredient: 'Ingredient',
};
