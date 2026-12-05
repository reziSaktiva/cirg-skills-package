# Cook It Real Good – admin skills (`cirg`)

One npm package with the skills and the CLI for the CIRG editorial team. Decisions: `docs/adr/`. Vocabulary: `CONTEXT.md`.

## For admins

One-time: accept the GitHub invite to this private repo, then run `gh auth login` (or any way of giving git HTTPS access). Node 20+ is required.

```bash
mkdir cirg-work && cd cirg-work
npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git init     # installs the skills into .claude/skills/
```

Step-by-step guide for non-developers: [SETUP.md](SETUP.md). After `init`, say "set me up" in Claude Code and the `cirg-setup` skill finishes the credentials.

To update, run the same `init` again (it also installs the CLI into the folder so skills start instantly) in the folder (it overwrites the skills).

Open the folder in Claude Code and ask for "keyword research" or "draft a post for this recipe". If a credential is missing the skill tells you to run `npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git auth <notion|dataforseo|wp>`: a form opens in your browser, you type the secret there, and it goes to `.env`. Secrets never go through the chat. Manual alternative: copy `.env.example` to `.env`.

## Commands

| Command | Status |
| --- | --- |
| `cirg init [--agent claude\|agents\|all]` | done |
| `cirg auth <notion\|dataforseo\|wp> [--terminal] [--no-verify]` | done |
| `cirg check <skill> [--offline]` | done |
| `cirg references fetch` | done (articles, link index, tag list) |
| `cirg keywords plan` / `apply <file>` | done, not tried live (ADR 0009) |
| `cirg images plan <folder>` / `apply [plan] [--only=roles]` | done, tuned against the chocolate fudge cake examples; not yet tried with real source photos |
| `cirg wp validate` / `create-draft <file>` | done, tried live with one draft (ADR 0010, 0004) |

## Develop

```bash
npm test
node bin/cirg.mjs --help
```

Layout: `bin/` entry, `src/` commands, `skills/` installed by `init`, `test/`. Two runtime dependencies, `sharp` and `opentype.js` (ADR 0011); Node 20+. The package is private and bundles the brand fonts (ADR 0013).
Skills: cirg-keyword-research, cirg-recipe-draft, cirg-image-edit, cirg-setup (onboarding).
`cirg-recipe-draft` rules are ported (template, block markup, output format); tried end to end once (stir-fry draft saved to WordPress); the Yoast focus keyphrase is not set automatically.

## Release

```bash
npm test
# bump "version" in package.json AND the #v<version> pin in every skills/**/*.md (ADR 0006)
git commit -am "Release v<version>" && git tag v<version> && git push && git push --tags
```

Admins get it through the private GitHub repo (no npm publish): add them under Settings → Collaborators.
