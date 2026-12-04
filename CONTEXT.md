# Context: CIRG admin skills

Glossary for this workspace. Keep terms consistent across skills, CLI and docs.

- **Admin**: a Cook It Real Good editor/admin who runs skills in Claude Code (or a similar agent) from a project folder. Comfortable with a terminal.
- **Skill**: a folder `skills/<name>/SKILL.md` (prefix `cirg-`) installed into the admin's folder by `npx <pkg> init`. Plain procedure; contains no secrets and no house content.
- **`cirg` CLI**: the Node CLI published to npm. Skills call it as `npx -y cirg@<pinned>`. Owns all calls to Notion, DataForSEO and WordPress, plus `cirg auth`.
- **Working folder**: the admin's (initially empty) folder where skills are installed and the agent is opened. Holds `.env`.
- **`.env`**: per-admin credentials and IDs, in the working folder, gitignored. Created lazily by `cirg auth`, never by the model.
- **Link index**: internal-link list generated at runtime from the WordPress API (replaces `build-link-index.py`).
- **`results/`**: gitignored folder in the working folder for reviewable output (keyword plans as `.json` + `.md` table) before anything is written to Notion.
- **`drafts/`**: gitignored folder in the working folder for recipe drafts (`<slug>.json`) before they are sent to WordPress.
- **`reference/`**: gitignored folder in the working folder, filled by the fetch-references step. Organised by type: `reference/articles/` (10 latest published posts as markdown) now; `reference/images/` later.
- **`assets/`**: future gitignored folder for thumbnail/video skills. Out of scope for now.
