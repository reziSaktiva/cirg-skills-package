// The story as a Facebook Story on the Page. A draft only, with no caption, no link and no music (Facebook allows none on
// stories through Buffer), no cover frame, and no AI-generated label (Facebook has none through Buffer).
// Buffer's Facebook settings (FacebookPostMetadataInput, https://developers.buffer.com/types/FacebookPostMetadataInput.md): `type` story is required.
import { pickChannel } from '../found.mjs';
import { askedAiLabel, noAiLabelNote } from '../ai-label.mjs';
import { storyTooLong } from '../story.mjs';

export default {
  id: 'facebook-story',
  output: 'story',
  network: 'facebook',
  type: 'story',
  needs: ['account', 'channels'],
  needsCaptions: false, // a story has no caption, so a run of only stories needs no captions file
  build({ found, captions, upload }) {
    const { channel, refuse } = pickChannel(found, 'facebook', 'Facebook');
    if (refuse) return { refuse };
    const tooLong = storyTooLong(upload, 'Facebook');
    if (tooLong) return { refuse: tooLong };
    const ai = askedAiLabel(captions, 'Facebook story');
    if (ai.refuse) return { refuse: ai.refuse };
    return {
      post: {
        channelId: channel.id,
        channelName: channel.name ?? null,
        createPost: { channelId: channel.id, saveToDraft: true, metadata: { facebook: { type: 'story' } } },
        summary: `Facebook Story on ${channel.name ?? 'Facebook'}, no caption${ai.on ? noAiLabelNote('Facebook') : ''}`,
      },
    };
  },
};
