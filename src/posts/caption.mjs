// Checks one piece of words (a caption, a title) against a network's limit, counted as Buffer counts (text.mjs).
import { bufferLength } from './text.mjs';

/**
 * -> { text } for words that fit, or { refuse } with the plain reason.
 * `what` names it for the editor ("TikTok caption"), `network` the network that sets the limit ("TikTok"), `field` the key
 * in the captions file.
 */
export function checkWords(value, { what, network, target, field = 'text', max, lineBreak = 1 }) {
  if (typeof value !== 'string' || !value.trim()) return { refuse: `There is no approved ${what} in the captions file (key "${target}", field "${field}").` };
  const length = bufferLength(value, { lineBreak });
  if (length > max) return { refuse: `The ${what} is ${length} characters and ${network} allows ${max.toLocaleString('en-US')}${lineBreak > 1 ? ' (a line break and an emoji each count as 2)' : ' (an emoji counts as 2)'}. Shorten it by ${length - max}.` };
  return { text: value };
}

/** The first 60 characters of a text, for a one-line summary. */
export const snippet = (text) => (text.length > 60 ? `${text.slice(0, 57)}...` : text);
