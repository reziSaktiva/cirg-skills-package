# 0001. One npm package: `init` installer + CLI + skills

Status: accepted (supersedes the earlier `npx skills add` plan). The install command and the skill folders are superseded: editors install a release file (ADR 0026) and `init` writes `.agents/skills` and `.claude/skills` (ADR 0024). Skills call the CLI through `npm run cirg:<command>` scripts, not `npx -y cirg@<version>`.

One repo, one npm package (named `cirg`, see ADR 0013). The admin makes an empty folder and runs `npx -y git+https://github.com/reziSaktiva/cirg-skills-package.git init`, which copies the skills into `.claude/skills/` (optionally `.agents/skills/`) and adds `.env` and `reference/` to `.gitignore`. Skills then call the same package as the CLI (`npx -y cirg@<version> ...`). Skills and CLI share one version and one release tag. This repo is the source of truth and migrates `cookitrealgood/admin-skills`; the Claude Desktop zips become a build output.

Rejected: `npx skills add` plus a separate CLI package (two installs, version drift); per-skill bundled scripts (duplicated code); MCP server (only MCP-capable agents).
