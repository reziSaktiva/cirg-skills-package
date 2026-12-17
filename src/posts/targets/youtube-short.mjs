// The reel as a YouTube Short. A draft only. Public, category Howto & Style (26), not made for kids; the AI-generated
// label (the altered or synthetic content disclosure) is off unless asked. YouTube takes no cover frame through Buffer
// (a custom thumbnail is app-only), so none is set.
// Buffer's YouTube settings (YoutubePostMetadataInput, https://developers.buffer.com/types/YoutubePostMetadataInput.md):
// `title` and `categoryId` (a string) are required on create; `type` short; the description is the post `text`.
// Limits and "<" ">" are in youtube-text.mjs. A Short is up to 3 minutes and 9:16 or 1:1; a reel is at most 100 s, 9:16.
import { pickChannel } from '../found.mjs';
import { checkYoutubeText } from '../youtube-text.mjs';
import { askedAiLabel } from '../ai-label.mjs';
import { snippet } from '../caption.mjs';

export const CATEGORY_HOWTO_AND_STYLE = '26';

export default {
  id: 'youtube-short',
  output: 'reel',
  network: 'youtube',
  type: 'short',
  needs: ['account', 'channels'],
  build({ found, captions }) {
    const { channel, refuse } = pickChannel(found, 'youtube', 'YouTube');
    if (refuse) return { refuse };
    const ai = askedAiLabel(captions, 'YouTube Short');
    if (ai.refuse) return { refuse: ai.refuse };
    const words = checkYoutubeText(captions, 'youtube-short');
    if (words.refuse) return { refuse: words.refuse };
    return {
      post: {
        channelId: channel.id,
        channelName: channel.name ?? null,
        createPost: {
          channelId: channel.id,
          text: words.text,
          saveToDraft: true,
          metadata: {
            youtube: { title: words.title, categoryId: CATEGORY_HOWTO_AND_STYLE, privacy: 'public', madeForKids: false, type: 'short', isAiGenerated: ai.on },
          },
        },
        summary: `YouTube Short on ${channel.name ?? 'YouTube'}, titled "${snippet(words.title)}"${ai.on ? ', with the AI-generated label' : ''}`,
      },
    };
  },
};
