// Optional step: ideas related to keywords the editor already likes (USA only). Nothing here approves or saves anything;
// the editor picks ideas and they go through the normal check like any other keywords.
import { RELATED_LIMIT, MAX_RELATED_SEEDS, normalizeKeyword, sendable, passes, relatedUnits } from './rules.mjs';

// seeds: keywords to find ideas for. known: normalized keywords to leave out (already in the result file).
export async function buildRelated({ ahrefs, seeds, known = new Set(), now = new Date() }) {
  const unique = [...new Set(seeds.map(normalizeKeyword).filter((k) => k && sendable(k)))];
  const chosen = unique.slice(0, MAX_RELATED_SEEDS);
  const base = new Set([...unique, ...known]); // left out everywhere; an idea may still show under several seeds
  const out = [];

  for (const seed of chosen) {
    let r = await ahrefs.relatedTerms(seed, 'US', { limit: RELATED_LIMIT });
    if (!r.ok) r = await ahrefs.relatedTerms(seed, 'US', { limit: RELATED_LIMIT }); // one retry (may spend units again)
    if (!r.ok) {
      // Seeds done before this one already spent units: hand them back so the caller can keep them.
      const err = new Error(`Ahrefs related keywords failed for "${seed}" (${r.reason}).`);
      err.partial = out;
      throw err;
    }
    const seen = new Set(base);
    const ideas = [];
    for (const i of r.ideas) {
      const k = normalizeKeyword(i.keyword);
      if (!sendable(k) || seen.has(k)) continue;
      seen.add(k);
      ideas.push({ keyword: k, sv: i.sv, kd: i.kd, goodInUSA: passes(i) });
    }
    out.push({ seed, ideas });
  }
  return { version: 1, createdAt: now.toISOString(), estimatedUnits: relatedUnits(chosen.length), seeds: out, skippedSeeds: unique.slice(MAX_RELATED_SEEDS) };
}

export function renderRelated(res) {
  const lines = ['# Related keywords (USA)', ''];
  for (const s of res.seeds) {
    lines.push(`## ${s.seed}`, '');
    if (!s.ideas.length) { lines.push('No new ideas found.', ''); continue; }
    lines.push('| Idea | SV | KD | Looks good in the USA |', '| --- | --- | --- | --- |');
    for (const i of s.ideas) lines.push(`| ${i.keyword} | ${i.sv ?? ''} | ${i.kd ?? ''} | ${i.goodInUSA ? 'yes' : ''} |`);
    lines.push('');
  }
  lines.push('"Looks good" means SV above 1000 and KD below 30 in the USA. An idea can still pass in another country, so the full 5-country check decides.', '');
  return lines.join('\n');
}
