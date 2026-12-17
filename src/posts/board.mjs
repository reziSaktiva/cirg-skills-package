// The editor's default Pinterest board, saved in cirg.json (not secret) as { posts: { pinterestBoard: { serviceId, name } } }.
// The boards themselves come from the found file (what the agent read from Buffer); this only remembers the choice.
import { readConfig, writeConfig } from '../chosen.mjs';

/** The saved default board { serviceId, name }, or null. */
export function readBoard(cwd) {
  const b = readConfig(cwd).posts?.pinterestBoard;
  return b && typeof b.serviceId === 'string' && b.serviceId ? { serviceId: b.serviceId, name: typeof b.name === 'string' ? b.name : b.serviceId } : null;
}

/** Saves the default board, keeping every other key in cirg.json (and in `posts`). */
export function saveBoard(cwd, board) {
  const posts = readConfig(cwd).posts;
  writeConfig(cwd, { posts: { ...(posts && typeof posts === 'object' && !Array.isArray(posts) ? posts : {}), pinterestBoard: { serviceId: board.serviceId, name: board.name } } });
}

/** The boards in the found file as { serviceId, name }; empty when there are none. */
export const boardsOf = (found) => (Array.isArray(found.pinterestBoards) ? found.pinterestBoards : [])
  .filter((b) => b && typeof b.serviceId === 'string')
  .map((b) => ({ serviceId: b.serviceId, name: typeof b.name === 'string' ? b.name : b.serviceId }));

/** The board the editor named: by its ID or by its name (any capitals), or undefined. */
export const matchBoard = (boards, wanted) => {
  const w = String(wanted).trim().toLowerCase();
  return boards.find((b) => b.serviceId.toLowerCase() === w) ?? boards.find((b) => b.name.trim().toLowerCase() === w);
};

export const boardNames = (boards) => boards.map((b) => b.name).join(', ');
