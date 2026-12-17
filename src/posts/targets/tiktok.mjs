// The reel as a TikTok video. A draft only. The cover is a frame of the hero shot; the AI-generated label is off unless asked.
// TikTok caption limit with a video: 2,200, counted in UTF-16 units (Buffer, Character Limits:
// https://developers.buffer.com/guides/character-limits.md, read 2026-12-17; photo posts allow 4,000, which we never send).
// Buffer's TikTok settings (TikTokPostMetadataInput, https://developers.buffer.com/types/TikTokPostMetadataInput.md): the
// caption is the post `text`; `title` is for photo posts only; the paid-partnership flags stay at Buffer's defaults.
import { pickChannel } from '../found.mjs';
import { checkWords, snippet } from '../caption.mjs';
import { askedAiLabel } from '../ai-label.mjs';
import { coverAssets } from '../cover.mjs';

export const CAPTION_MAX = 2200;

export default {
  id: 'tiktok',
  output: 'reel',
  network: 'tiktok',
  type: 'video',
  needs: ['account', 'channels'],
  build({ output, found, captions }) {
    const { channel, refuse } = pickChannel(found, 'tiktok', 'TikTok');
    if (refuse) return { refuse };
    const ai = askedAiLabel(captions, 'TikTok video');
    if (ai.refuse) return { refuse: ai.refuse };
    const words = checkWords(captions?.text, { what: 'TikTok caption for the reel', network: 'TikTok', target: 'tiktok', max: CAPTION_MAX });
    if (words.refuse) return { refuse: words.refuse };
    return {
      post: {
        channelId: channel.id,
        channelName: channel.name ?? null,
        createPost: {
          channelId: channel.id,
          text: words.text,
          saveToDraft: true,
          metadata: { tiktok: { isAiGenerated: ai.on } },
          ...coverAssets(output),
        },
        summary: `TikTok video on ${channel.name ?? 'TikTok'}: "${snippet(words.text)}"${ai.on ? ', with the AI-generated label' : ''}`,
      },
    };
  },
};
