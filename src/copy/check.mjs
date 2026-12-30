// What code can count in an article draft (cirg-copywriting, ADR 0039). Facts and required keywords are errors; style is only
// advice, shown by `validate` and never by `create-draft`, so it cannot hold a draft up.
import { decode } from '../references/fetch.mjs';

export const STORY_SOURCES = ['editor', 'answers', 'none'];
const MAX_WORDS = 1650;
const MAX_ROUNDUP_WORDS = 750; // around the list; the ones the owner chose had 580 to 640, the ones turned down 970
const THIN_WORDS = 950; // the drafts the owner turned down had 700 to 880
const MAX_EXCLAMATIONS = { recipe: 3, roundup: 5 };
const REPEAT_WORDS = 8;

// Phrases that had become a habit on the site. Kept here, not in the skill text, so the writer is not primed with them.
const WORN = [
  /more times than I can( even)? count/i, /to die for/i, /game[- ]changer/i, /mouth[- ]?watering/i, /restaurant[- ](quality|style)/i,
  /(better|beats?) (than )?(any )?take-?(out|away)/i, /famil(y|y's) favou?rite/i, /culinary (journey|adventure)/i, /look no further/i,
  /say (goodbye|hello) to/i, /comfort food/i, /never look back/i, /in no time/i, /(burst|bursting) (of|with) flavou?r/i, /ha(ha)+/i, /\blol\b/i,
];
// People only the editor can bring into the article.
const PEOPLE = /\b(?:my|our) (?:\w+ )?(husband|wife|partner|boyfriend|girlfriend|daughter|son|kids?|children|toddler|family|mum|mom|mother|dad|father|nan|nana|grandma|grandmother|grandpa|sister|brother|friends?|neighbou?rs?|guests?)\b/i;

// Things that would have happened to the editor, or a habit of theirs.
const EVENTS = /\b(?:(?:in|at) (?:my|our) (?:house|home|place)|(?:my|our) (?:first|second|last|early) (?:attempts?|try|tries|batch|tray|time)|I(?:[’']ve| have)? (?:tested|served|brought|burnt|burned|made (?:this|these|it|them))|I (?:always|usually|often) (?:make|cook|serve))\b/i;

// The words a reader sees: no block data, photo spots or tags. Each block ends in a line break, so sentences stay apart.
export const plainText = (html) => decode(String(html ?? '')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<mark>\[IMAGE:[\s\S]*?<\/mark>/g, '')
  .replace(/<\/(p|h\d|li|div)>/gi, '\n')
  .replace(/<[^>]*>/g, ''))
  .replace(/\[IMAGE:[^\]]*\]/g, '').replace(/\[\[[A-Z_]+\]\]/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();

const words = (s) => plainText(s).toLowerCase().replace(/[’']/g, '').match(/[\p{L}\p{N}]+/gu) ?? [];
const SMALL = new Set(['a', 'an', 'and', 'for', 'how', 'in', 'of', 'on', 'recipe', 'recipes', 'the', 'to', 'with']);
const stem = (w) => (w.length > 3 ? w.replace(/(?<=o|ch|sh|x)es$|(?<!s)s$/, '').replace(/ie$/, 'y') : w);

// True when every main word of the keyword is there, in any order: "Scrambled Eggs in the Air Fryer" has "air fryer scrambled egg recipe".
export function hasKeyword(text, keyword) {
  const have = new Set(words(text).map(stem));
  const need = words(keyword).filter((w) => !SMALL.has(w));
  return need.length > 0 && need.every((w) => have.has(stem(w)));
}

const headings = (content) => [...String(content ?? '').matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => plainText(m[1]));
const paragraphs = (content) => [...String(content ?? '').matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => plainText(m[1])).filter(Boolean);
const firstSentence = (content) => (paragraphs(content)[0] ?? '').split(/(?<=[.!?])\s/)[0];

export function checkKeyword(d, errors) {
  const kw = d.seo?.focus_keyphrase;
  if (typeof kw !== 'string' || !kw.trim()) return; // checkSeo says it is missing
  const places = { title: d.title, 'web address (slug)': d.slug === undefined ? kw : String(d.slug).replace(/-/g, ' '), 'first sentence': firstSentence(d.content), 'meta description': d.seo.meta_description };
  for (const [name, text] of Object.entries(places)) if (text && !hasKeyword(text, kw)) errors.push(`The focus keyword "${kw}" is not in the ${name}.`);
}

export function checkStory(d, { required }, errors, warnings) {
  if (d.story_source === undefined && !required) warnings.push('story_source is not set: the kitchen story was not checked.');
  else if (!STORY_SOURCES.includes(d.story_source)) errors.push(`story_source must be ${STORY_SOURCES.map((s) => `"${s}"`).join(', ')}.`);
  if (d.story_source !== 'none') return;
  const person = plainText(d.content).match(PEOPLE);
  if (person) errors.push(`The editor gave no kitchen story, but the article mentions "${person[0]}". Only the editor can bring a person in.`);
  const event = plainText(d.content).match(EVENTS);
  if (event) errors.push(`The editor gave no kitchen story, but the article says "${event[0]}". Only the editor can say what happened.`);
}

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const COUNT = new RegExp(`\\b(\\d+|${NUMBERS.slice(2).join('|')})\\s+((?:[\\w'’&-]+\\s+){0,6}?)(recipes?|dishes|sides|ideas|meals|dinners|lunches|breakfasts|desserts|salads|soups|snacks|drinks|ways)\\b`, 'gi');
const NOT_A_COUNT = /\b(minutes?|mins?|hours?|ingredients?|steps?|of|days?|weeks?|people|servings?|pots?|pans?|cups?|\d+)\b/i;

// Every place that says how many recipes the roundup has must agree with the list. Links name other roundups, so they are left out.
export function checkCounts(d, listToken, errors) {
  if (!Array.isArray(d.items) || !d.items.length || typeof d.content !== 'string') return;
  const before = d.content.split(listToken)[0].replace(/<a\s[\s\S]*?<\/a>/gi, '');
  const places = { intro: paragraphs(before)[0], 'list heading': headings(before).at(-1), 'meta description': d.seo?.meta_description };
  for (const [name, text] of Object.entries(places)) {
    for (const [said, n, between] of String(text ?? '').matchAll(COUNT)) {
      const count = Number(n) || NUMBERS.indexOf(n.toLowerCase());
      if (!NOT_A_COUNT.test(between) && count !== d.items.length) errors.push(`The ${name} says "${said}" but the list has ${d.items.length}.`);
    }
  }
}

// Runs of REPEAT_WORDS words. The parts every article shares (the closing request, links to other posts) are left out.
// Kitchen directions can only be said one way, so repeating them is fine.
const DIRECTION = /\d|airtight|container|fridge|refrigerat|freez|microwave|minutes|preheat|skillet|basket|over medium|single layer/;
const ROUTINE = /before you go|leave a comment|star rating|follow me on|let me know/i;
function runs(html) {
  const out = new Set();
  for (const line of plainText(String(html ?? '').replace(/<li>\s*<a\s[\s\S]*?<\/a>\s*<\/li>/gi, '')).split('\n')) {
    if (ROUTINE.test(line)) continue;
    const w = words(line);
    for (let i = 0; i + REPEAT_WORDS <= w.length; i++) {
      const run = w.slice(i, i + REPEAT_WORDS).join(' ');
      if (!DIRECTION.test(run)) out.add(run);
    }
  }
  return out;
}

const opener = (s) => words(s)[0];

/**
 * Style advice for the writer: a list of sentences, [] when there is none.
 * recent: [{ name, text, description }] of posts and drafts this one must not echo.
 */
export function styleAdvice(d, { kind, recent = [] }) {
  const advice = [];
  if (!d || typeof d.content !== 'string') return advice;
  const body = [d.content, ...(kind === 'roundup' && Array.isArray(d.items) ? d.items.map((i) => `<p>${i?.summary ?? ''}</p>`) : [])].join('\n');
  const text = plainText(body);

  const own = text.split('\n').filter((l) => !ROUTINE.test(l)).join('\n');
  const marks = (own.match(/!/g) ?? []).length;
  if (marks > MAX_EXCLAMATIONS[kind]) advice.push(`${marks} exclamation marks; keep at most ${MAX_EXCLAMATIONS[kind]}.`);
  const worn = [...new Set(WORN.map((re) => `${text}\n${d.seo?.meta_description ?? ''}`.match(re)?.[0]).filter(Boolean))];
  if (worn.length) advice.push(`Worn phrases: ${worn.map((w) => `"${w}"`).join(', ')}. Say what is true of this dish instead, or cut.`);
  const count = text.split(/\s+/).filter(Boolean).length;
  if (kind === 'recipe' && count > MAX_WORDS) advice.push(`${count} words; the most is ${MAX_WORDS}. Cut what the reader would skip.`);
  const around = plainText(d.content).split(/\s+/).filter(Boolean).length;
  if (kind === 'roundup' && around > MAX_ROUNDUP_WORDS) advice.push(`${around} words around the list; roundups here have 550 to 700. Shorten what slows down choosing a recipe.`);
  if (kind === 'recipe' && count < THIN_WORDS) advice.push(`${count} words; posts here usually have 1,000 to 1,300. Look for where it lists facts and says nothing to the reader.`);

  const kw = d.seo?.focus_keyphrase;
  const h2 = headings(d.content);
  if (kw && h2.length) {
    const n = h2.filter((h) => hasKeyword(h, kw)).length;
    if (n < 2) advice.push(`The focus keyword is in ${n} of ${h2.length} main headings; use it in at least 2.`);
    else if (h2.length >= 5 && n / h2.length > 0.6) advice.push(`The focus keyword is in ${n} of ${h2.length} main headings; let some go without it.`);
    const alt = d.content.match(/\[IMAGE:[\s\S]*?ALT:\s*([\s\S]*?)\.?\s*(?:SIZE:|\])/)?.[1];
    if (alt && words(alt).join(' ') === words(kw).join(' ')) advice.push('The first photo\'s alt text is only the focus keyword; describe what the photo shows.');
  }

  const first = opener(d.seo?.meta_description);
  const same = recent.filter((r) => first && opener(r.description) === first);
  if (same.length >= 3) advice.push(`The meta description starts with "${first}", like ${same.length} recent ones; start another way.`);

  const mine = runs(body);
  const echoes = new Map();
  for (const r of recent) {
    const hit = [...runs(r.text)].find((x) => mine.has(x));
    if (hit) echoes.set(hit, [...(echoes.get(hit) ?? []), r.name]);
  }
  for (const [hit, names] of echoes) advice.push(`Same words as ${names.join(', ')}: "${hit}". Write it afresh.`);
  return advice;
}
