// cirg assistant <subcommand>: the read-only front door for where a recipe is and how it did (ADR 0032). It never writes to Buffer,
// WordPress or a log, and never calls Buffer (the agent reads Buffer and saves what it read in a file). Each subcommand is a file in
// src/assistant/sub/ (progress now; insights and WordPress reads come with the later slices).
import { load, names } from '../assistant/registry.mjs';

export default async function assistant(ctx) {
  const [sub, ...rest] = ctx.args;
  const run = sub ? await load('sub', sub) : null;
  if (!run) throw new Error(`Usage: cirg assistant ${names('sub').join(' | ')} <recipe> [flags] (flags with a value are written --name=value; put -- before them: npm run cirg:assistant -- progress <recipe> --found=<file>)`);
  return run({ ...ctx, args: rest });
}
