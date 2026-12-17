// The instagram-post image as an Instagram feed post. A draft only; the AI-generated label is off unless the editor asked.
// Instagram caption limit: 2,200, the same as for a Reel (Buffer, Character Limits:
// https://developers.buffer.com/guides/character-limits.md, read 2026-12-17; one row for Instagram), counted in UTF-16 units
// with each line break counting 2.
import { pickChannel } from '../found.mjs';
import { checkWords, snippet } from '../caption.mjs';
import { askedAiLabel, aiSummary } from '../ai-label.mjs';
import { draftPost } from '../draft.mjs';

export const CAPTION_MAX = 2200;

export default {
  id: 'instagram-post',
  output: 'instagram-post',
  network: 'instagram',
  type: 'post',
  needs: ['account', 'channels'],
  /** -> { post: { channelId, channelName, createPost, summary } } | { skip } | { refuse } */
  build({ found, captions }) {
    const { channel, refuse } = pickChannel(found, 'instagram');
    if (refuse) return { refuse };
    const ai = askedAiLabel(captions, 'Instagram feed post');
    if (ai.refuse) return { refuse: ai.refuse };
    const words = checkWords(captions?.text, { what: 'Instagram caption', network: 'Instagram', target: 'instagram-post', max: CAPTION_MAX, lineBreak: 2 });
    if (words.refuse) return { refuse: words.refuse };
    return draftPost({
      channel,
      network: 'instagram',
      createPost: {
        text: words.text,
        metadata: { instagram: { type: 'post', shouldShareToFeed: true, isAiGenerated: ai.on } },
      },
      summary: (name) => `Instagram feed post on ${name}: "${snippet(words.text)}"${aiSummary(ai)}`,
    });
  },
};
