// The story as an Instagram Story. A draft only, with no caption (Instagram's own: a story's text, links and stickers are
// added in the Instagram app). It is not shared to the grid, and it has no cover frame: a story has no cover. The
// AI-generated label is off unless the editor asked for it (a story with a synthetic voice-over is still real footage).
// Buffer's Instagram settings (InstagramPostMetadataInput, https://developers.buffer.com/types/InstagramPostMetadataInput.md):
// `type` story and `shouldShareToFeed` are required.
import { pickChannel } from '../found.mjs';
import { askedAiLabel } from '../ai-label.mjs';
import { storyTooLong } from '../story.mjs';

export default {
  id: 'instagram-story',
  output: 'story',
  network: 'instagram',
  type: 'story',
  needs: ['account', 'channels'],
  needsCaptions: false, // a story has no caption, so a run of only stories needs no captions file
  build({ found, captions, upload }) {
    const { channel, refuse } = pickChannel(found, 'instagram', 'Instagram');
    if (refuse) return { refuse };
    const tooLong = storyTooLong(upload, 'Instagram');
    if (tooLong) return { refuse: tooLong };
    const ai = askedAiLabel(captions, 'Instagram story');
    if (ai.refuse) return { refuse: ai.refuse };
    return {
      post: {
        channelId: channel.id,
        channelName: channel.name ?? null,
        createPost: {
          channelId: channel.id,
          saveToDraft: true,
          metadata: { instagram: { type: 'story', shouldShareToFeed: false, isAiGenerated: ai.on } },
        },
        summary: `Instagram Story on ${channel.name ?? 'Instagram'}, no caption${ai.on ? ', with the AI-generated label' : ''}`,
      },
    };
  },
};
