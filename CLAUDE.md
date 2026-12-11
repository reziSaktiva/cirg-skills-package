# Cook It Real Good skills workspace
Build skills (`skills/<name>/SKILL.md`) and tools (`tools/`) that help admins cook recipes and produce content.
Existing related skills: cirg-keyword-research, cirg-create-recipe-draft.
Keep secrets out of the repo; use `.env` (gitignored).

## Git flow
- Branches: `<type>/<short-kebab-description>` (feat, fix, docs, refactor, test, ci, chore), cut from `origin/staging`. Follow the `git-branch-naming` skill.
- PR into `staging` first; a PR from `staging` into `main` releases. Never commit to `main` or `staging` directly.
- Never add AI attribution (Co-Authored-By, "Generated with") to commits or PRs.
