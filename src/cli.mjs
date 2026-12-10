const HELP = `cirg: Cook It Real Good admin CLI

Usage:
  cirg init [--agent auto|all|claude,cursor,...]   Install skills into this folder
  cirg auth --widget [names] [--file]     The keys form (HTML) for the agent to show; --file saves it as a page and opens it in a browser
  cirg auth --watch [names] [--verify]    Wait for the form's Save, then save like --paste (run in the background while the form is shown)
  cirg auth --paste [names] [--verify]    Read the keys the editor copied from the form, save to .env, clear the clipboard (doctor checks them next)
  cirg auth --describe [names]            JSON of the services and fields (labels, help, connected or not; never a value)
  cirg auth <notion|ahrefs|wp ...> --from-env
                                          Read the fields from environment variables, verify, save to .env (scripts and tests)
                                          Run via npm: flags go after --, e.g. npm run cirg:auth -- --paste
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
      else if (argv[i + 1] && !argv[i + 1].startsWith('--') && ['agent', 'count'].includes(k)) flags[k] = argv[++i];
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
