export const TOKEN = '[[RECIPE_CARD]]';

const isInt = (n) => Number.isInteger(n) && n >= 0;
export const str = (v) => typeof v === 'string' && v.trim().length > 0;

// The checks a recipe post and a roundup share (src/roundup/validate.mjs).
export function checkContent(content, token, linkIndex, errors) {
  if (!str(content)) return errors.push('content (block HTML) is required.');
  const n = content.split(token).length - 1;
  if (n !== 1) errors.push(`content must contain ${token} exactly once (found ${n}).`);
  if (/<img\b/i.test(content)) errors.push('content must not contain <img> tags; use the [IMAGE: ...] placeholder.');
  const opens = (content.match(/<!-- wp:[a-z0-9/-]+(?: \{.*?\})? -->/g) ?? []).length;
  const closes = (content.match(/<!-- \/wp:[a-z0-9/-]+ -->/g) ?? []).length;
  if (opens !== closes) errors.push(`Block comments do not match: ${opens} opening vs ${closes} closing.`);
  if (/<script\b/i.test(content)) errors.push('content must not contain <script>.');
  if (linkIndex) {
    for (const m of content.matchAll(/href="(https:\/\/www\.cookitrealgood\.com\/[^"#?]*)"/g)) {
      if (!linkIndex.has(m[1])) errors.push(`Internal link not in the link index: ${m[1]}`);
    }
  }
}

export function checkTerms(d, tagIndex, errors) {
  for (const k of ['categories', 'tags']) if (d[k] !== undefined && !(Array.isArray(d[k]) && d[k].every(str))) errors.push(`${k} must be a list of names.`);
  if (tagIndex && Array.isArray(d.tags)) {
    for (const t of d.tags) if (str(t) && !tagIndex.has(t.toLowerCase())) errors.push(`Tag not on the site: "${t}". Use a tag from reference/tags.md or remove it.`);
  }
}

export function checkSeo(d, errors, warnings) {
  const s = d.seo;
  if (!str(s.focus_keyphrase)) errors.push('seo.focus_keyphrase is required.');
  else if (s.focus_keyphrase !== s.focus_keyphrase.toLowerCase()) errors.push('seo.focus_keyphrase must be lower case.');
  const len = (s.meta_description ?? '').length;
  if (!len) errors.push('seo.meta_description is required.');
  else if (len < 120 || len > 140) errors.push(`seo.meta_description must be 120 to 140 characters (it is ${len}).`);
  if (str(d.slug) && str(s.focus_keyphrase) && !d.slug.includes(s.focus_keyphrase.replace(/\s+/g, '-'))) warnings.push('The slug does not contain the hyphenated focus keyphrase.');
}

// Returns {errors, warnings}. Errors block sending; warnings are shown but do not.
// linkIndex: optional Set of allowed internal URLs (from reference/links.md).
// tagIndex: optional Set of lower-cased existing tag names (from reference/tags.md).
export function validateDraft(d, { linkIndex = null, tagIndex = null } = {}) {
  const errors = [];
  const warnings = [];
  if (!d || typeof d !== 'object') return { errors: ['The draft file is not a JSON object.'], warnings };

  if (!str(d.title)) errors.push('title is required.');
  checkContent(d.content, TOKEN, linkIndex, errors);
  checkTerms(d, tagIndex, errors);
  if (!Array.isArray(d.categories) || !d.categories.length) warnings.push('No categories set (normally "Recipes" plus sub-categories).');

  const r = d.recipe;
  if (!r || typeof r !== 'object') errors.push('recipe is required.');
  else {
    if (!str(r.name)) errors.push('recipe.name is required.');
    for (const k of ['servings', 'prep_time', 'cook_time', 'total_time']) if (r[k] !== undefined && !isInt(r[k])) errors.push(`recipe.${k} must be a whole number${k.endsWith('time') ? ' of minutes' : ''}.`);
    if (!Array.isArray(r.ingredients) || !r.ingredients.length) errors.push('recipe.ingredients needs at least one group.');
    else r.ingredients.forEach((g, i) => {
      if (!Array.isArray(g?.items) || !g.items.length) errors.push(`recipe.ingredients[${i}] needs items.`);
      else g.items.forEach((it, j) => { if (!str(it?.name)) errors.push(`recipe.ingredients[${i}].items[${j}].name is required.`); });
    });
    if (!Array.isArray(r.instructions) || !r.instructions.length) errors.push('recipe.instructions needs at least one group.');
    else r.instructions.forEach((g, i) => { if (!Array.isArray(g?.steps) || !g.steps.length || !g.steps.every(str)) errors.push(`recipe.instructions[${i}].steps must be a list of non-empty steps.`); });
    for (const k of ['course', 'cuisine', 'keywords']) if (r[k] !== undefined && !(Array.isArray(r[k]) && r[k].every(str))) errors.push(`recipe.${k} must be a list of names.`);
  }

  if (!d.seo || typeof d.seo !== 'object') warnings.push('No seo block: the Yoast focus keyphrase and meta description will not be set.');
  else checkSeo(d, errors, warnings);
  return { errors, warnings };
}

// Reads reference/links.md (written by `cirg references fetch`): every absolute site URL in it is allowed.
export function parseLinkIndex(markdown) {
  return new Set([...markdown.matchAll(/https:\/\/www\.cookitrealgood\.com\/[^\s)"'<>]*/g)].map((m) => m[0]));
}

// Reads reference/tags.md: lines of the form "- name (count)".
export function parseTagIndex(markdown) {
  return new Set([...markdown.matchAll(/^- (.+?) \(\d+\)$/gm)].map((m) => m[1].toLowerCase()));
}
