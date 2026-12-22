const YOAST = 'yoast-seo/update-post-seo-data';
const CREATE = 'cirg/create-recipe-draft';

// Map our seo fields onto the input names the Yoast ability declares. Only fields the ability
// really has are sent (it rejects unknown ones). Returns {args, unset}: unset = fields we could not set.
export function yoastArgs(schema, postId, seo) {
  const props = Object.keys(schema?.properties ?? {});
  const pick = (...names) => names.find((n) => props.includes(n));
  const idKey = pick('post_id', 'id', 'postId');
  if (!idKey) return null;
  const args = { [idKey]: postId };
  const unset = [];
  const mdKey = pick('meta_description', 'metadesc', 'description');
  if (mdKey) args[mdKey] = seo.meta_description; else unset.push('meta description');
  const kwKey = pick('focus_keyphrase', 'focuskw', 'focus_keyword', 'keyphrase');
  if (kwKey) args[kwKey] = seo.focus_keyphrase; else unset.push('focus keyphrase');
  return { args, unset };
}

// Puts the Yoast fields on a new draft. What cannot be set goes to out.warnings, with the text to type by hand.
export async function setSeo(wp, postId, seo, out) {
  const manual = `Type into the Yoast SEO box under the editor: focus keyphrase "${seo.focus_keyphrase}", meta description "${seo.meta_description}".`;
  try {
    const plan = yoastArgs(await wp.inputSchema(YOAST), postId, seo);
    if (!plan) throw new Error('could not read the Yoast ability fields');
    await wp.callAbility(YOAST, plan.args);
    out.seo = plan.unset.length ? 'partly set' : 'set';
    if (plan.unset.length) out.warnings.push(`The site cannot set the ${plan.unset.join(' or ')} automatically. ${manual}`);
  } catch (e) {
    out.seo = 'failed';
    out.warnings.push(`Yoast fields were not set (${e.message}). ${manual}`);
  }
}

export async function createDraft({ wp, draft }) {
  const input = { title: draft.title, content: draft.content, recipe: draft.recipe };
  for (const k of ['slug', 'categories', 'tags']) if (draft[k] !== undefined && draft[k] !== '' ) input[k] = draft[k];
  const created = await wp.callAbility(CREATE, input);
  const out = { postId: created.post_id, recipeId: created.recipe_id, status: created.status, editUrl: created.edit_url, warnings: created.warnings ?? [], seo: 'not set' };

  if (draft.seo && created.post_id) await setSeo(wp, created.post_id, draft.seo, out);
  return out;
}
