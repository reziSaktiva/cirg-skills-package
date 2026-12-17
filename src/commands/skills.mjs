// The jobs this editor does (ADR 0025).
//   cirg skills                 list each job skill and whether it is chosen
//   cirg skills choose <jobs>   save the choice in cirg.json: keywords, recipe, images, videos, full-videos, posts (comma or space separated), or all
import { JOB_SKILLS, readChosen, readAgents, resolveJobs, writeChosen, CONFIG_FILE } from '../chosen.mjs';
import { installBufferMcpFor } from './mcp.mjs';

const POSTS = 'cirg-schedule-posts';
const TIER_ONE = 'Use Claude Code, Codex or Cursor for posting.';

// `init` runs before the job question, so choosing posts adds Buffer's server here, for the agents already set up (ADR 0030).
export function addBufferMcp(cwd) {
  const done = installBufferMcpFor(cwd, readAgents(cwd) ?? []);
  const changed = done.filter((m) => m.result === 'created' || m.result === 'updated');
  if (changed.length) console.log(`Added the Buffer MCP to ${changed.map((m) => m.file).join(', ')} (the editor signs in to Buffer once in the agent; no secret). Quit and reopen the agent.`);
  const skipped = done.filter((m) => m.result === 'skipped');
  if (skipped.length) console.log(`Could not add the Buffer MCP to ${skipped.map((m) => m.file).join(', ')} (the file is not plain JSON or has its own MCP layout). Add it by hand: guides/BUFFER-SETUP.md.`);
  if (!done.length) console.log(`Posting is not set up for the agent here. ${TIER_ONE}`);
}

export default async function skillsCommand({ args, cwd }) {
  const [sub, ...rest] = args;
  if (sub === 'choose') {
    const skills = resolveJobs(rest);
    writeChosen(cwd, skills);
    console.log(`Saved in ${CONFIG_FILE}: ${skills.join(', ')}. The doctor now checks only these.`);
    if (skills.includes(POSTS)) addBufferMcp(cwd);
    return 0;
  }
  if (sub) throw new Error('Usage: cirg skills | skills choose <keywords,recipe,images,videos,full-videos,posts|all>');
  const chosen = readChosen(cwd);
  for (const s of JOB_SKILLS) console.log(`${!chosen || chosen.includes(s) ? '✓' : '-'} ${s}`);
  if (!chosen) console.log(`(Nothing chosen yet, so every skill counts. Save a choice with: npm run cirg:skills -- choose <jobs>)`);
  return 0;
}
