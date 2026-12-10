const HELP = `cirg: Cook It Real Good admin CLI

Usage:
  cirg init [--agent auto|all|claude,cursor,...]   Install skills into this folder
  cirg auth --serve [names] [--no-open]   Start a one-off form on 127.0.0.1 where the editor types the keys; they are verified
                                          and saved to .env, never sent to the chat. Prints a one-time link.
  cirg auth --describe [names]            JSON of the services and fields the credentials widget draws (no values)
  cirg auth --from-file <json> [names]    Read {"KEY": "value"} from a file, verify, save to .env, delete the file
                                          (the agent runs this with what the credentials widget in the cirg-setup skill sent)
                                          Run via npm: flags go after --, e.g. npm run cirg:auth -- --from-file .cirg-auth.json
  cirg auth <notion|ahrefs|wp ...> --from-env
                                          Same, reading the fields from environment variables
  cirg doctor [--offline] [--json] [--strict]
                                          Is the project ready to use? One verdict per skill, with the fix
  cirg check <skill> [--offline]          Report missing or invalid credentials (JSON)
  cirg references fetch [--count N]       Save latest articles and link index to reference/
  cirg keywords check|run|related|related-save|related-notion|save|notion|lookup  Check keywords with Ahrefs, keep the results, optionally add to Notion
  cirg images plan <folder> | apply [plan] [--only=roles]
                                          Make the 8 branded images from recipe photos
  cirg video plan <folder> | frames [plan] [--rendered] | apply [plan] [--only=reel,story]
                                          Cut raw side and top clips into a reel and a story
  cirg wp validate | create-draft <file>   Check a draft file, then save it to WordPress as a draft
`;

const COMMANDS = {
  init: () => import('./commands/init.mjs'),
  auth: () => import('./commands/auth.mjs'),
  doctor: () => import('./commands/doctor.mjs'),
  check: () => import('./commands/check.mjs'),
  references: () => import('./commands/references.mjs'),
  keywords: () => import('./commands/keywords.mjs'),
  images: () => import('./commands/images.mjs'),
  video: () => import('./commands/video.mjs'),
  wp: () => import('./commands/wp.mjs'),
};

export function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=');
      if (v !== undefined) flags[k] = v;
      else if (argv[i + 1] && !argv[i + 1].startsWith('--') && ['agent', 'count', 'from-file'].includes(k)) flags[k] = argv[++i];
      else flags[k] = true;
    } else positional.push(a);
  }
  return { positional, flags };
}

export async function run(argv) {
  const [name, ...rest] = argv;
  if (!name || name === '--help' || name === '-h' || name === 'help') {
    process.stdout.write(HELP);
    return 0;
  }
  const loader = COMMANDS[name];
  if (!loader) {
    console.error(`Unknown command: ${name}\n`);
    process.stderr.write(HELP);
    return 1;
  }
  const mod = await loader();
  const { positional, flags } = parseArgs(rest);
  return mod.default({ name, args: positional, flags, cwd: process.cwd() });
}
