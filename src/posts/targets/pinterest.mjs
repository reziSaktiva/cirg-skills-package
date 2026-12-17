// The pinterest image as a Pinterest pin with a title, a board and a link to the recipe's live article. A draft only.
// Pinterest limits: pin title 100 characters, description 500 (Buffer, Character Limits:
// https://developers.buffer.com/guides/character-limits.md, read 2026-12-17), counted in UTF-16 units like every network.
// The description is the post `text`; the board, title and link go in `metadata.pinterest` (PinterestPostMetadataInput:
// boardServiceId, title, url; https://developers.buffer.com/types/PinterestPostMetadataInput.md).
// The board is the editor's saved default (cirg.json), or the one the captions file names for this pin ("board": a name or ID).
// The link is the live article, found by slug; until it is published the pin waits (skip) and the other posts go ahead. That check
// comes before the board: a pin that cannot be posted yet does not ask the editor to choose a board.
import { pickChannel } from '../found.mjs';
import { bufferLength } from '../text.mjs';
import { boardsOf, boardNames, matchBoard, readBoard } from '../board.mjs';
import { articleSlug, findLiveArticle } from '../live-article.mjs';

export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 500;

export default {
  id: 'pinterest',
  output: 'pinterest',
  network: 'pinterest',
  type: 'pin',
  needs: ['account', 'channels', 'boards'],
  /** -> { post: { channelId, channelName, createPost, summary } } | { skip } | { refuse } */
  async build({ cwd, recipe, found, captions, fetchFn, foundFile = '<foundFile>' }) {
    const { channel, refuse } = pickChannel(found, 'pinterest', 'Pinterest');
    if (refuse) return { refuse };

    const title = captions?.title;
    const text = captions?.text;
    if (typeof title !== 'string' || !title.trim()) return { refuse: 'There is no approved Pinterest title in the captions file (key "pinterest", field "title").' };
    if (typeof text !== 'string' || !text.trim()) return { refuse: 'There is no approved Pinterest description in the captions file (key "pinterest", field "text").' };
    const problems = [];
    const titleLength = bufferLength(title);
    const textLength = bufferLength(text);
    if (titleLength > TITLE_MAX) problems.push(`The Pinterest title is ${titleLength} characters and Pinterest allows ${TITLE_MAX}. Shorten it by ${titleLength - TITLE_MAX}.`);
    if (textLength > DESCRIPTION_MAX) problems.push(`The Pinterest description is ${textLength} characters and Pinterest allows ${DESCRIPTION_MAX} (an emoji counts as 2). Shorten it by ${textLength - DESCRIPTION_MAX}.`);
    if (problems.length) return { refuse: problems.join(' ') };

    const slug = articleSlug(cwd, recipe);
    const article = await findLiveArticle({ slug, fetchFn });
    if (article.error) return { skip: `Could not check the site for the article "${slug}" (${article.error}), so the Pinterest pin waits. Run this again in a moment.` };
    if (!article.url) return { skip: `The article "${slug}" is not live yet, so the Pinterest pin waits: the pin links to the article. Publish the article, then run this again. The other posts are not held up.` };

    const boards = boardsOf(found);
    if (!boards.length) return { refuse: 'There are no Pinterest boards in the found file. Read them with get_channel for the Pinterest channel and save them as "pinterestBoards".' };
    let board;
    if (captions.board !== undefined) {
      board = matchBoard(boards, captions.board);
      if (!board) return { refuse: `"${captions.board}" is not one of the Pinterest boards (${boardNames(boards)}). Ask the editor which board this pin goes on.` };
    } else {
      const saved = readBoard(cwd);
      if (!saved) return { refuse: `No default Pinterest board is saved yet. Ask the editor which board their pins go on (${boardNames(boards)}), then save the choice: npm run cirg:posts -- board --found=${foundFile} --choose="<board name>"` };
      board = boards.find((b) => b.serviceId === saved.serviceId);
      if (!board) return { refuse: `The saved Pinterest board "${saved.name}" is no longer in Buffer's list of boards (${boardNames(boards)}). Ask the editor which board to use and save it again: npm run cirg:posts -- board --found=${foundFile} --choose="<board name>"` };
    }

    return {
      post: {
        channelId: channel.id,
        channelName: channel.name ?? null,
        createPost: {
          channelId: channel.id,
          text,
          saveToDraft: true,
          metadata: { pinterest: { boardServiceId: board.serviceId, title, url: article.url } },
        },
        summary: `Pinterest pin on ${channel.name ?? 'Pinterest'}, board ${board.name}: "${title}", linking to ${article.url}`,
      },
    };
  },
};
