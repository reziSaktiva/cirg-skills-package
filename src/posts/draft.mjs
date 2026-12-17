// The shape every target returns for a post it will make: a draft, and only a draft (ADR 0030).

import { networkLabel } from './found.mjs';

/**
 * -> { post: { channelId, channelName, createPost, summary } }
 * `createPost` holds what is particular to the post (text, metadata, assets). The channel and `saveToDraft: true` are added
 * here, so no target prints anything but a draft. `summary(name)` is the one line for the editor; `name` is the channel's
 * name, or the network's when the channel has none.
 */
export function draftPost({ channel, network, createPost, summary }) {
  const name = channel.name ?? networkLabel(network);
  return {
    post: {
      channelId: channel.id,
      channelName: channel.name ?? null,
      createPost: { channelId: channel.id, ...createPost, saveToDraft: true },
      summary: summary(name),
    },
  };
}
