// The reel as a Facebook Reel on the Page. A draft only. Skipped, with a note, when the reel is over 90 seconds.
// Facebook takes no custom cover through Buffer and the AI-generated label does not exist there, so neither is set.
// Reel length: 3 to 90 s (Buffer Help Center, Sharing videos / Using Facebook with Buffer; research_notes/Buffer upload Q3).
// Text limit: 5,000, counted in UTF-16 units (Buffer, Character Limits: https://developers.buffer.com/guides/character-limits.md,
// read 2026-12-17; the guide gives no separate Reel figure). Buffer's Facebook settings (FacebookPostMetadataInput):
// `type` reel is required; `firstComment` is not allowed on reels.
import { pickChannel } from '../found.mjs';
import { checkWords, snippet } from '../caption.mjs';
import { askedAiLabel, noAiLabelNote } from '../ai-label.mjs';

export const CAPTION_MAX = 5000;
export const REEL_MAX_SECONDS = 90;

export default {
  id: 'facebook-reel',
  output: 'reel',
  network: 'facebook',
  type: 'reel',
  needs: ['account', 'channels'],
  build({ found, captions, upload }) {
    const seconds = upload.seconds === undefined ? undefined : Math.round(upload.seconds * 10) / 10;
    if (seconds > REEL_MAX_SECONDS) return { skip: `The reel is ${seconds} seconds and Facebook Reels are ${REEL_MAX_SECONDS} seconds or less, so there is no Facebook Reel. The other networks are not affected.` };
    const { channel, refuse } = pickChannel(found, 'facebook', 'Facebook');
    if (refuse) return { refuse };
    const ai = askedAiLabel(captions, 'Facebook Reel');
    if (ai.refuse) return { refuse: ai.refuse };
    const words = checkWords(captions?.text, { what: 'Facebook caption for the reel', network: 'Facebook', target: 'facebook-reel', max: CAPTION_MAX });
    if (words.refuse) return { refuse: words.refuse };
    return {
      post: {
        channelId: channel.id,
        channelName: channel.name ?? null,
        createPost: { channelId: channel.id, text: words.text, saveToDraft: true, metadata: { facebook: { type: 'reel' } } },
        summary: `Facebook Reel on ${channel.name ?? 'Facebook'}: "${snippet(words.text)}"${ai.on ? noAiLabelNote('Facebook') : ''}`,
      },
    };
  },
};
