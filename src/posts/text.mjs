// How Buffer counts the length of a caption: in UTF-16 code units, not in the characters you see, so an emoji or a bold
// Unicode letter counts as 2 (https://developers.buffer.com/guides/character-limits.md).
/** Length of `text` in UTF-16 units; `lineBreak` is what each line break counts as (Instagram counts 2). */
export function bufferLength(text, { lineBreak = 1 } = {}) {
  const s = String(text).replace(/\r\n?/g, '\n');
  return s.length + (s.match(/\n/g)?.length ?? 0) * (lineBreak - 1);
}
