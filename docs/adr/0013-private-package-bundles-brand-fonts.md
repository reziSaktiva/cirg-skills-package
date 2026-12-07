# 0013. The cirg package bundles the brand fonts

Status: updated. The repo and package were first private; the repo is now public (see the last section). The private-repo reasoning below is kept as history.

`cirg-image-edit` needs four fonts (Lovelo, Ms Madi, Khula, Gabriola). Lovelo and Gabriola are not open-licence, so we publish `cirg` as a private npm package (and keep this repo private) and ship all four font files under `skills/cirg-image-edit/assets/fonts/`. `npm run cirg -- init` then installs everything the admin needs with no extra download. This replaces the "public" part of ADR 0001.

## Considered Options

- Ship only the open-licence fonts and download the other two from a private place: two install paths to maintain.
- Swap Lovelo and Gabriola for open-licence lookalikes: the images would no longer match the team's existing designs.

## Consequences

Admins need npm access to the private package. Confirm the Lovelo and Gabriola licences allow team use before the first release.

## Distribution (update)

No npm publish: private npm packages need a paid plan. Admins run `npx -y git+https://github.com/reziSaktiva/cirg-skills-package.git init` with read access to this private repo; the command has no version, so editors get `main`; git tags exist for rollback. Replaces the private-npm distribution.

`init` also runs `npm install --save-dev` of this package into the working folder and adds one script per command to that folder's `package.json` (`cirg:auth`, `cirg:check`, `cirg:references`, `cirg:keywords`, `cirg:images`, `cirg:wp`, each `"cirg <command>"`; an existing script of the same name is never overwritten). Skills and admins run `npm run cirg:<command>` (about 0.5 s) instead of `npx -y git+...#tag` (about 5 s per call). Inside a script npm puts the local `cirg` binary on the PATH, so no `npx` is involved and nothing is ever downloaded from the npm registry (which has an unrelated package history for the name `cirg`). Extra words pass through (`npm run cirg:auth wp`), but npm swallows flags unless they follow `--`: `npm run cirg:images -- apply <plan> --only=ingredient`.

## Update: the repository is public

The repo was renamed `cirg-skills-package` and made public. Admins no longer need a GitHub invite, account or login; they only need Node 20+ and Git for the `git+https` install. The brand font files are still shipped in the repo, so the Lovelo and Gabriola licence question above still has to be settled (see `skills/cirg-image-edit/assets/fonts/README.md`, which still says the repo must stay private).
