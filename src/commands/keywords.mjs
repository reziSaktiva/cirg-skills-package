import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from '../env.mjs';
import { createNotion } from '../notion.mjs';
import { createDfs } from '../dataforseo.mjs';
import { buildPlan, renderMarkdown } from '../keywords/plan.mjs';
import { applyPlan } from '../keywords/apply.mjs';

function need(env, keys) {
  const missing = keys.filter((k) => !env[k]);
  if (missing.length) throw new Error(`Missing in .env: ${missing.join(', ')}. Run: npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git check cirg-keyword-research`);
}

export default async function keywords({ args, cwd }) {
  const [sub, file] = args;
  const env = loadEnv(cwd);
  if (sub === 'plan') {
    need(env, ['NOTION_TOKEN', 'NOTION_KEYWORDS_DB', 'DATAFORSEO_LOGIN', 'DATAFORSEO_PASSWORD']);
    const plan = await buildPlan({
      notion: createNotion({ token: env.NOTION_TOKEN }),
      dfs: createDfs({ login: env.DATAFORSEO_LOGIN, password: env.DATAFORSEO_PASSWORD }),
      databaseId: env.NOTION_KEYWORDS_DB,
    });
    const stamp = plan.createdAt.replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
    const dir = path.join(cwd, 'results');
    fs.mkdirSync(dir, { recursive: true });
    const jsonFile = path.join(dir, `keywords-${stamp}.json`);
    const mdFile = jsonFile.replace(/\.json$/, '.md');
    fs.writeFileSync(jsonFile, JSON.stringify(plan, null, 2));
    fs.writeFileSync(mdFile, renderMarkdown(plan));
    console.log(JSON.stringify({ planFile: path.relative(cwd, jsonFile), tableFile: path.relative(cwd, mdFile), counts: plan.counts, cost: plan.cost, moreWaiting: plan.moreWaiting, wroteToNotion: false }, null, 2));
    return plan.counts.total === 0 ? 3 : 0; // 3 = nothing waiting in AI Processing
  }
  if (sub === 'apply') {
    if (!file) throw new Error('Usage: cirg keywords apply <plan.json>');
    need(env, ['NOTION_TOKEN', 'NOTION_KEYWORDS_DB']);
    const plan = JSON.parse(fs.readFileSync(path.resolve(cwd, file), 'utf8'));
    const results = await applyPlan({ notion: createNotion({ token: env.NOTION_TOKEN }), plan, databaseId: env.NOTION_KEYWORDS_DB });
    console.log(JSON.stringify(results, null, 2));
    return results.some((r) => r.result.startsWith('Failed')) ? 1 : 0;
  }
  throw new Error('Usage: cirg keywords plan | cirg keywords apply <plan.json>');
}
