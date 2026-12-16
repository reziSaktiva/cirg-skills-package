// cirg notion table <link or ID>: save which Notion table holds the keywords (NOTION_KEYWORDS_DB in .env). The ID is
// not a secret, so the editor can paste the table's link in chat; this is how the Notion MCP sign-in learns the table.
import { writeEnvVars } from '../env.mjs';
import { normalizeId } from '../notion.mjs';

export default async function notion({ args, cwd }) {
  const [sub, link] = args;
  if (sub !== 'table' || !link) throw new Error('Usage: cirg notion table <link or ID of the keywords table>');
  let id;
  try { id = normalizeId(link); } catch {
    console.error('✗ That is not a Notion table link. Open the keywords table as a full page and copy its link (Share, Copy link).');
    return 1;
  }
  writeEnvVars(cwd, { NOTION_KEYWORDS_DB: id });
  console.log('✓ Saved the Notion keywords table.');
  return 0;
}
