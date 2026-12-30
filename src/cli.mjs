const HELP = `cirg: Cook It Real Good admin CLI

Usage:
  cirg init [--agent auto|all|other|claude,codex,...]    Install skills into the folder the chosen platform reads; --agent picks the platform
  cirg auth --widget [names] [--file]     The keys form (HTML) for the agent to show; --file saves it as a page and prints its address (--open also opens the default browser)
  cirg auth --serve [names] [--open]      Serve the keys form on 127.0.0.1 and print a one-time link; Save writes .env directly (no clipboard)
  cirg auth --watch [names] [--verify]    Wait for the form's Save, then save like --paste (run in the background while the form is shown)
  cirg auth --paste [names] [--verify]    Read the keys the editor copied from the form, save to .env, clear the clipboard (doctor checks them next)
                                          Run via npm: flags go after --, e.g. npm run cirg:auth -- --paste
  cirg doctor [--offline] [--json]         READY / NOT READY for each chosen skill; exits 1 when a chosen skill is not ready
  cirg update [--check]                   Install the newest release here and refresh the skills (keeps .env and your work)
  cirg skills [choose <jobs>]             List the job skills, or save the editor's jobs (keywords, recipe, roundup, images, videos, full-videos, all) in cirg.json
                                          Is the project ready to use? One verdict per skill, with the fix
  cirg check <skill> [--offline]          Report missing or invalid credentials (JSON)
  cirg references fetch [--count N]       Save latest articles, voice posts and link index to reference/
  cirg keywords check|estimate|run|related|related-save|related-notion|save|notion|lookup  Rank keywords from Ahrefs MCP results, keep them, optionally add to Notion
  cirg mcp install | ahrefs-header        Add the Ahrefs MCP (and the Notion MCP for Claude Code, Cursor, Codex) to each agent's MCP file; the Ahrefs key stays in .env
  cirg notion table <link>                Save which Notion table holds the keywords (for the Notion MCP sign-in)
  cirg mcp env [--remove]                 Set AHREFS_MCP_KEY from .env for agents that cannot read .env (Cursor, Codex, Gemini CLI, OpenCode)
  cirg images plan <folder> | apply [plan] [--only=roles]
                                          Make the 8 branded images from recipe photos
  cirg images preview <recipe> [--post=<id>]
                                          Show the recipe's WordPress draft with its finished images, as a page on this computer (reads the site, sends nothing)
  cirg images send <recipe>               Add the images of the last preview to the WordPress draft (only after the editor's yes)
  cirg video plan <folder> | frames [plan] [--rendered] | apply [plan] [--only=reel,story]
                                          Cut raw side and top clips into a reel and a story
  cirg posts plan <recipe> [--outputs=..] [--versions=..] [--found=<file>] [--captions=<file>] [--again=<target>]
        | record <recipe> --target=... --post-id=... | schedule <recipe> --posts=<IDs> [--at=<time>] [--found=<file>] [--done]
        | list <recipe> [--status=..] | board [--found=<file> --choose=<name>]
                                          Post finished work (reel, story, full video, Pinterest pin, Instagram post) to Buffer as drafts: check every value and print the posts, record what Buffer created, then schedule the drafts the editor said yes to. Exit 5: read Buffer first; exit 4: the editor must say yes to a repeat
  cirg assistant progress <recipe> [--found=<file>]
                                          Read-only: where a recipe is in the eight-step recipe workflow, what comes next, whether its article is live and what Buffer shows posted for its link (from a found file)
  cirg assistant insights --found=<file>
                                          Read-only: totals per channel against the prior period, best posts per network and the "too few views to judge" rule, from a found file of what Buffer showed
  cirg assistant match <recipe> --found=<file> [--link=<url>]
                                          Read-only: how a recipe or its article did across networks, posts matched by post record or the article's link, from a found file
  cirg assistant article find <topic words> | seo <slug> | low
                                          Read-only: find an article on the site, read its SEO state (keyphrase, scores, numbers that disagree), or list recent articles that score low
  cirg log add <skill> --title=... --status=... --path=...   Add a row to logs/<skill>/log.md
  cirg log images <projects/recipe>                          Log every image of a recipe, one row each
  cirg wp validate | create-draft <file>   Check a draft file, then save it to WordPress as a draft
  cirg roundup find <words or recipe links...>
                                          Read-only: published recipes (with their recipe ID) and existing roundups for a theme
  cirg roundup read <post links...>       Read-only: the text, recipe photo and total time of published posts, or the text of another site's page
  cirg roundup validate <roundup.json>    Check a roundup article file before its result file is written
  cirg roundup create-draft <roundup.json>
                                          Save an approved roundup to WordPress as a draft: a WP Recipe Maker List and the post that shows it
`;

const COMMANDS = {
  init: () => import('./commands/init.mjs'),
  auth: () => import('./commands/auth.mjs'),
  doctor: () => import('./commands/doctor.mjs'),
  check: () => import('./commands/check.mjs'),
  references: () => import('./commands/references.mjs'),
  keywords: () => import('./commands/keywords.mjs'),
  mcp: () => import('./commands/mcp.mjs'),
  images: () => import('./commands/images.mjs'),
  video: () => import('./commands/video.mjs'),
  wp: () => import('./commands/wp.mjs'),
  log: () => import('./commands/log.mjs'),
  skills: () => import('./commands/skills.mjs'),
  update: () => import('./commands/update.mjs'),
  notion: () => import('./commands/notion.mjs'),
  roundup: () => import('./commands/roundup.mjs'),
  posts: () => import('./commands/posts.mjs'),
};

export function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const body = a.slice(2);
      const eq = body.indexOf('='); // split on the first '=' only: values like URLs contain more
      const k = eq === -1 ? body : body.slice(0, eq);
      const v = eq === -1 ? undefined : body.slice(eq + 1);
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
