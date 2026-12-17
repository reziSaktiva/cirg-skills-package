// The jobs this editor does (ADR 0025).
//   cirg skills                 list each job skill and whether it is chosen
//   cirg skills choose <jobs>   save the choice in cirg.json: keywords, recipe, images, videos, full-videos (comma or space separated), or all
import { JOB_SKILLS, readChosen, resolveJobs, writeChosen, CONFIG_FILE } from '../chosen.mjs';

export default async function skillsCommand({ args, cwd }) {
  const [sub, ...rest] = args;
  if (sub === 'choose') {
    const skills = resolveJobs(rest);
    writeChosen(cwd, skills);
    console.log(`Saved in ${CONFIG_FILE}: ${skills.join(', ')}. The doctor now checks only these.`);
    return 0;
  }
  if (sub) throw new Error('Usage: cirg skills | skills choose <keywords,recipe,images,videos,full-videos|all>');
  const chosen = readChosen(cwd);
  for (const s of JOB_SKILLS) console.log(`${!chosen || chosen.includes(s) ? '✓' : '-'} ${s}`);
  if (!chosen) console.log(`(Nothing chosen yet, so every skill counts. Save a choice with: npm run cirg:skills -- choose <jobs>)`);
  return 0;
}
