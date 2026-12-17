// The AI-generated label (ADR 0030): off unless the editor asks for it on a post. The editor's yes is written in the
// captions file, per target: { "tiktok": { "text": "...", "aiGenerated": true } }. Buffer has the flag on Instagram,
// TikTok and YouTube only; Facebook and Pinterest have none, so a target there prints no flag and says so.
// (https://developers.buffer.com/types/CreatePostInput.md, research_notes/Buffer upload/buffer_upload.md Q6.)

/** -> { on: boolean } or { refuse } when "aiGenerated" is not true or false. */
export function askedAiLabel(captions, label) {
  const v = captions?.aiGenerated;
  if (v === undefined || v === false || v === true) return { on: v === true };
  return { refuse: `"aiGenerated" for the ${label} in the captions file must be true or false (it is off unless the editor asks for it on this post).` };
}

/** What a target without the flag says when the editor asked for it. */
export const noAiLabelNote = (network) => ` (the editor asked for the AI-generated label, but ${network} has none through Buffer, so none is set)`;

/**
 * The end of a post's summary line for the label: nothing when it is off, "with the AI-generated label" when it is on, or the
 * note that the network has none (`noFlagNetwork`, the network's name) when the editor asked on a network without it.
 */
export const aiSummary = (ai, noFlagNetwork) => {
  if (!ai.on) return '';
  return noFlagNetwork ? noAiLabelNote(noFlagNetwork) : ', with the AI-generated label';
};
