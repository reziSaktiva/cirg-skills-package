// cirg posts board [--found=<file> --choose=<board name or ID>]
// The editor's default Pinterest board, saved in cirg.json and used for every pin until they choose another. Without flags it
// prints the saved board. With both, it saves the board named from the found file's boards (what the agent read from Buffer).
import { readFound } from '../found.mjs';
import { boardsOf, boardNames, matchBoard, readBoard, saveBoard } from '../board.mjs';

export default async function board({ flags = {}, cwd }) {
  if (flags.found === undefined && flags.choose === undefined) {
    console.log(JSON.stringify({ default: readBoard(cwd) }, null, 2));
    return 0;
  }
  if (typeof flags.choose !== 'string' || !flags.choose.trim()) throw new Error('--choose needs the board the editor picked, written as --choose="<board name>" (with --found=<foundFile>)');
  const found = readFound(cwd, flags.found);
  const boards = boardsOf(found);
  if (!boards.length) throw new Error('There are no Pinterest boards in the found file. Read them with get_channel for the Pinterest channel and save them as "pinterestBoards" first.');
  const chosen = matchBoard(boards, flags.choose);
  if (!chosen) throw new Error(`"${flags.choose}" is not one of the Pinterest boards: ${boardNames(boards)}. Ask the editor which one they want.`);
  saveBoard(cwd, chosen);
  console.log(JSON.stringify({ saved: chosen }, null, 2));
  return 0;
}
