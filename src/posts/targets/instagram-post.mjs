// The instagram-post image as an Instagram feed post. A draft only; the AI-generated label is off unless the editor asked.
// Instagram caption limit: 2,200, the same as for a Reel (Buffer, Character Limits:
// https://developers.buffer.com/guides/character-limits.md, read 2026-12-17; one row for Instagram), counted in UTF-16 units
// with each line break counting 2.
import { pickChannel } from '../found.mjs';
import { bufferLength } from '../text.mjs';
import { askedAiLabel } from '../ai-label.mjs';

export const CAPTION_MAX = 2200;

export default {
  id: 'instagram-post',
  output: 'instagram-post',
  network: 'instagram',
  type: 'post',
  needs: ['account', 'channels'],
  /** -> { post: { channelId, channelName, createPost, summary } } | { skip } | { refuse } */
  build({ found, captions }) {
    const { channel, refuse } = pickChannel(found, 'instagram', 'Instagram');
    if (refuse) return { refuse };
    const ai = askedAiLabel(captions, 'Instagram feed post');
    if (ai.refuse) return { refuse: ai.refuse };
    const text = captions?.text;
    if (typeof text !== 'string' || !text.trim()) return { refuse: 'There is no approved Instagram caption for the feed post in the captions file (key "instagram-post", field "text").' };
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
          metadata: { instagram: { type: 'post', shouldShareToFeed: true, isAiGenerated: ai.on } },
        },
        summary: `Instagram feed post on ${channel.name ?? 'Instagram'}: "${text.length > 60 ? `${text.slice(0, 57)}...` : text}"${ai.on ? ', with the AI-generated label' : ''}`,
      },
    };
  },
};
