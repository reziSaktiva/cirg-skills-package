import { loadEnv } from '../env.mjs';
import { fetchReferences, DEFAULT_BASE } from '../references/fetch.mjs';

export default async function references({ args, flags, cwd }) {
  if (args[0] !== 'fetch') {
    console.error('Usage: cirg references fetch [--count N]');
    return 1;
  }
  const count = flags.count ? Number(flags.count) : 10;
  if (!Number.isInteger(count) || count < 1 || count > 50) {
    console.error('--count must be a whole number from 1 to 50.');
    return 1;
  }
  const base = loadEnv(cwd).WP_URL || DEFAULT_BASE;
  try {
    const r = await fetchReferences({ cwd, base, count });
    console.log(`Saved ${r.articles} articles to reference/articles/, ${r.links} links to reference/links.md and ${r.tags} tags to reference/tags.md.`);
    return 0;
  } catch (e) {
    console.error(`Could not fetch references: ${e.message}`);
    return 1;
  }
}
