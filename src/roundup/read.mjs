// The text of published CIRG posts, so a roundup summary uses only facts from the recipe's own post. Public API, never writes.
import { decode, front, htmlToMarkdown } from '../references/fetch.mjs';
import { siteReader, slugOf, cardIds, text } from './find.mjs';

export async function readForRoundup(links, { fetchFn = fetch } = {}) {
  const get = siteReader(fetchFn);
  const posts = [];
  const notFound = [];
  for (const query of links) {
    const { slug, why } = slugOf(query);
    if (why) { notFound.push({ query, why }); continue; }
    const [post] = await get(`posts?slug=${encodeURIComponent(slug)}&_fields=title,link,content`);
    if (!post) { notFound.push({ query, why: 'no published post has that link' }); continue; }
    const ids = [...new Set(cardIds(post))];
    const records = ids.length ? await get(`wprm_recipe?include=${ids.join(',')}&per_page=100`) : [];
    posts.push({
      title: text(post.title.rendered),
      link: front(post.link),
      recipes: records.map((r) => ({ recipeId: r.id, name: decode(r.recipe.name), image: r.recipe.image_url ?? '', totalMinutes: Number(r.recipe.total_time) || null })),
      text: htmlToMarkdown(post.content.rendered),
    });
  }
  return { posts, notFound };
}
