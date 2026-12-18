// The reel as an Instagram Reel, also shown in the profile grid. A draft only.
// Instagram caption limit: 2,200, counted in UTF-16 units with each line break counting 2
// (Buffer, Character Limits: https://developers.buffer.com/guides/character-limits.md, read 2026-12-17).
import { pickChannel } from '../found.mjs';
import { checkWords, snippet } from '../caption.mjs';
import { askedAiLabel, aiSummary } from '../ai-label.mjs';
import { coverAssets } from '../cover.mjs';
import { draftPost } from '../draft.mjs';

export const CAPTION_MAX = 2200;

export default {
  id: 'instagram-reel',
  output: 'reel',
  network: 'instagram',
  type: 'reel',
  needs: ['account', 'channels'],
  /** -> { post: { channelId, channelName, createPost, summary } } | { skip } | { refuse } */
  build({ output, found, captions }) {
    const { channel, refuse } = pickChannel(found, 'instagram');
    if (refuse) return { refuse };
    const ai = askedAiLabel(captions, 'Instagram Reel');
    if (ai.refuse) return { refuse: ai.refuse };
    const words = checkWords(captions?.text, { what: 'Instagram caption', network: 'Instagram', target: 'instagram-reel', max: CAPTION_MAX, lineBreak: 2 });
    if (words.refuse) return { refuse: words.refuse };
    return draftPost({
      channel,
      network: 'instagram',
      createPost: {
        text: words.text,
        metadata: { instagram: { type: 'reel', shouldShareToFeed: true, isAiGenerated: ai.on } },
        ...coverAssets(output),
      },
      summary: (name) => `Instagram Reel on ${name}, also in the grid: "${snippet(words.text)}"${aiSummary(ai)}`,
    });
  },
};
