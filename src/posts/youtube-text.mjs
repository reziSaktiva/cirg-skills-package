// YouTube's rules for a title and a description, through Buffer: title 100 characters, description 5,000, and neither may
// contain "<" or ">" (the API rejects a draft or scheduled post that does). Source: Buffer, Character Limits,
// https://developers.buffer.com/guides/character-limits.md, read 2026-12-17. Buffer does not check the description length at
// creation, so a long one is accepted and then fails when it publishes; check it here. Shared by the YouTube targets.
import { checkWords } from './caption.mjs';

/** YouTube's category "Howto & Style", which every post of ours uses (a string, as Buffer takes it). */
export const CATEGORY_HOWTO_AND_STYLE = '26';
export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 5000;

/**
 * -> { title, text } for words that are allowed, or { refuse } with the plain reason.
 * `captions` is captionsFile[target]: { title, text }.
 */
export function checkYoutubeText(captions, target) {
  const title = checkWords(captions?.title, { what: 'YouTube title', network: 'YouTube', target, field: 'title', max: TITLE_MAX });
  if (title.refuse) return title;
  const description = checkWords(captions?.text, { what: 'YouTube description', network: 'YouTube', target, field: 'text', max: DESCRIPTION_MAX });
  if (description.refuse) return description;
  for (const [what, words] of [['title', title.text], ['description', description.text]]) {
    const bad = words.match(/[<>]/)?.[0];
    if (bad) return { refuse: `The YouTube ${what} has a "${bad}" and YouTube does not allow "<" or ">" in titles or descriptions. Take it out and ask the editor to approve the words again.` };
  }
  return { title: title.text, text: description.text };
}
