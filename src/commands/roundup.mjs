// cirg roundup find <search words or CIRG links...>: read-only, for cirg-create-roundup-draft.
import { findForRoundup } from '../roundup/find.mjs';

const USAGE = 'Usage: cirg roundup find <search words or recipe links...> (one search per argument; quote a phrase)';

export default async function roundup({ args }) {
  const [sub, ...queries] = args;
  if (sub !== 'find' || !queries.length) throw new Error(USAGE);
  console.log(JSON.stringify(await findForRoundup(queries), null, 2));
  return 0;
}
