// The full video as a YouTube long video, first as an unlisted test (ADR 0030). A draft only. Buffer's help pages say YouTube
// Shorts only, but its API has had a long-video type since 2026-11-24 (`PostType.regularVideo`,
// `YoutubePostMetadataInput.type` = short | regularVideo), and nobody has yet seen a 16:9 video post that way. So the first
// post is unlisted: if Buffer takes it, the editor makes it public in YouTube; if not, the editor uploads the video in YouTube
// Studio and the agent gives the title and description to paste (skills/cirg-schedule-posts/references/full-video.md).
// Settings: category Howto & Style (26), not made for kids, the AI-generated label off unless asked. YouTube takes no cover
// frame through Buffer. Title and description limits and "<" ">" are in youtube-text.mjs. The description is the post `text`.
import { pickChannel } from '../found.mjs';
import { checkYoutubeText } from '../youtube-text.mjs';
import { askedAiLabel } from '../ai-label.mjs';
import { snippet } from '../caption.mjs';
import { CATEGORY_HOWTO_AND_STYLE } from './youtube-short.mjs';

export default {
  id: 'youtube-full',
  output: 'full',
  network: 'youtube',
  type: 'regularVideo',
  needs: ['account', 'channels'],
  build({ found, captions }) {
    const { channel, refuse } = pickChannel(found, 'youtube', 'YouTube');
    if (refuse) return { refuse };
    const ai = askedAiLabel(captions, 'full video');
    if (ai.refuse) return { refuse: ai.refuse };
    const words = checkYoutubeText(captions, 'youtube-full');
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
            youtube: { title: words.title, categoryId: CATEGORY_HOWTO_AND_STYLE, privacy: 'unlisted', madeForKids: false, type: 'regularVideo', isAiGenerated: ai.on },
          },
        },
        summary: `Unlisted YouTube long-video test on ${channel.name ?? 'YouTube'}, titled "${snippet(words.title)}"${ai.on ? ', with the AI-generated label' : ''}`,
      },
    };
  },
};
