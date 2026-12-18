// The pinterest image as a Pinterest pin with a title, a board and a link to the recipe's live article. A draft only.
// Pinterest limits: pin title 100 characters, description 500 (Buffer, Character Limits:
// https://developers.buffer.com/guides/character-limits.md, read 2026-12-17), counted in UTF-16 units like every network.
// The description is the post `text`; the board, title and link go in `metadata.pinterest` (PinterestPostMetadataInput:
// boardServiceId, title, url; https://developers.buffer.com/types/PinterestPostMetadataInput.md).
// The board is the editor's saved default (cirg.json), or the one the captions file names for this pin ("board": a name or ID).
// The link is the live article, found by slug; until it is published the pin waits (skip) and the other posts go ahead. That check
// comes before the board: a pin that cannot be posted yet does not ask the editor to choose a board.
import { pickChannel } from '../found.mjs';
import { checkWords } from '../caption.mjs';
import { boardsOf, boardNames, matchBoard, readBoard } from '../board.mjs';
import { articleSlug, findLiveArticle } from '../live-article.mjs';
import { draftPost } from '../draft.mjs';

export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 500;

/** The approved title and description as { title, text }, or { refuse } naming every problem with them. */
function pinWords(captions) {
  const title = checkWords(captions?.title, { what: 'Pinterest title', network: 'Pinterest', target: 'pinterest', field: 'title', max: TITLE_MAX });
  const description = checkWords(captions?.text, { what: 'Pinterest description', network: 'Pinterest', target: 'pinterest', field: 'text', max: DESCRIPTION_MAX });
  const refuse = [title.refuse, description.refuse].filter(Boolean).join(' ');
  return refuse ? { refuse } : { title: title.text, text: description.text };
}

/** The link to the recipe's live article as { url }, or { skip } with the reason the pin has to wait. */
async function liveLink({ cwd, recipe, fetchFn }) {
  const slug = articleSlug(cwd, recipe);
  const article = await findLiveArticle({ slug, fetchFn });
  if (article.error) return { skip: `Could not check the site for the article "${slug}" (${article.error}), so the Pinterest pin waits. Run this again in a moment.` };
  if (!article.url) return { skip: `The article "${slug}" is not live yet, so the Pinterest pin waits: the pin links to the article. Publish the article, then run this again. The other posts are not held up.` };
  return { url: article.url };
}

/** The board for this pin as { board }, or { refuse }: the one the captions name, else the editor's saved default. */
function pinBoard({ cwd, found, captions, foundFile }) {
  const boards = boardsOf(found);
  if (!boards.length) return { refuse: 'There are no Pinterest boards in the found file. Read them with get_channel for the Pinterest channel and save them as "pinterestBoards".' };
  const choose = `npm run cirg:posts -- board --found=${foundFile} --choose="<board name>"`;
  if (captions.board !== undefined) {
    const board = matchBoard(boards, captions.board);
    return board ? { board } : { refuse: `"${captions.board}" is not one of the Pinterest boards (${boardNames(boards)}). Ask the editor which board this pin goes on.` };
  }
  const saved = readBoard(cwd);
  if (!saved) return { refuse: `No default Pinterest board is saved yet. Ask the editor which board their pins go on (${boardNames(boards)}), then save the choice: ${choose}` };
  const board = boards.find((b) => b.serviceId === saved.serviceId);
  return board ? { board } : { refuse: `The saved Pinterest board "${saved.name}" is no longer in Buffer's list of boards (${boardNames(boards)}). Ask the editor which board to use and save it again: ${choose}` };
}

export default {
  id: 'pinterest',
  output: 'pinterest',
  network: 'pinterest',
  type: 'pin',
  needs: ['account', 'channels', 'boards'],
  /** -> { post: { channelId, channelName, createPost, summary } } | { skip } | { refuse } */
  async build({ cwd, recipe, found, captions, fetchFn, foundFile = '<foundFile>' }) {
    const { channel, refuse } = pickChannel(found, 'pinterest');
    if (refuse) return { refuse };
    const words = pinWords(captions);
    if (words.refuse) return { refuse: words.refuse };
    const link = await liveLink({ cwd, recipe, fetchFn });
    if (link.skip) return { skip: link.skip };
    const picked = pinBoard({ cwd, found, captions, foundFile });
    if (picked.refuse) return { refuse: picked.refuse };
    return draftPost({
      channel,
      network: 'pinterest',
      createPost: {
        text: words.text,
        metadata: { pinterest: { boardServiceId: picked.board.serviceId, title: words.title, url: link.url } },
      },
      summary: (name) => `Pinterest pin on ${name}, board ${picked.board.name}: "${words.title}", linking to ${link.url}`,
    });
  },
};
