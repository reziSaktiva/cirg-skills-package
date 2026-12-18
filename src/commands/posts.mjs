// cirg posts <subcommand>: posting finished outputs through Buffer's MCP (ADR 0030). The agent reads and writes Buffer;
// this command decides every value (ADR 0027) and never calls Buffer. Each subcommand is a file in src/posts/sub/.
import { load, names } from '../posts/registry.mjs';

export default async function posts(ctx) {
  const [sub, ...rest] = ctx.args;
  const run = sub ? await load('sub', sub) : null;
  if (!run) throw new Error(`Usage: cirg posts ${names('sub').join(' | ')} <recipe> [flags] (flags with a value are written --name=value; put -- before them: npm run cirg:posts -- plan <recipe> --found=<file>)`);
  return run({ ...ctx, args: rest });
}
