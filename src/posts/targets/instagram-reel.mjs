// The reel as an Instagram Reel, also shown in the profile grid. A draft only.
// Instagram caption limit: 2,200, counted in UTF-16 units with each line break counting 2
// (Buffer, Character Limits: https://developers.buffer.com/guides/character-limits.md, read 2026-12-17).
import { pickChannel } from '../found.mjs';
import { bufferLength } from '../text.mjs';
import { askedAiLabel } from '../ai-label.mjs';
import { coverAssets } from '../cover.mjs';

export const CAPTION_MAX = 2200;

export default {
  id: 'instagram-reel',
  output: 'reel',
  network: 'instagram',
  type: 'reel',
  needs: ['account', 'channels'],
  /** -> { post: { channelId, channelName, createPost, summary } } | { skip } | { refuse } */
  build({ output, found, captions }) {
    const { channel, refuse } = pickChannel(found, 'instagram', 'Instagram');
    if (refuse) return { refuse };
    const ai = askedAiLabel(captions, 'Instagram Reel');
    if (ai.refuse) return { refuse: ai.refuse };
    const text = captions?.text;
    if (typeof text !== 'string' || !text.trim()) return { refuse: 'There is no approved Instagram caption for the reel in the captions file (key "instagram-reel", field "text").' };
    const length = bufferLength(text, { lineBreak: 2 });
    if (length > CAPTION_MAX) return { refuse: `The Instagram caption is ${length} characters and Instagram allows ${CAPTION_MAX.toLocaleString('en-US')} (a line break and an emoji each count as 2). Shorten it by ${length - CAPTION_MAX}.` };
    return {
      post: {
        channelId: channel.id,
        channelName: channel.name ?? null,
        createPost: {
          channelId: channel.id,
          text,
          saveToDraft: true,
          metadata: { instagram: { type: 'reel', shouldShareToFeed: true, isAiGenerated: ai.on } },
          ...coverAssets(output),
        },
        summary: `Instagram Reel on ${channel.name ?? 'Instagram'}, also in the grid: "${text.length > 60 ? `${text.slice(0, 57)}...` : text}"`,
      },
    };
  },
};
