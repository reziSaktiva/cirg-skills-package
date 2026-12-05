# 0013. The cirg package is private and bundles the brand fonts

`cirg-image-edit` needs four fonts (Lovelo, Ms Madi, Khula, Gabriola). Lovelo and Gabriola are not open-licence, so we publish `cirg` as a private npm package (and keep this repo private) and ship all four font files under `skills/cirg-image-edit/assets/fonts/`. `npx cirg init` then installs everything the admin needs with no extra download. This replaces the "public" part of ADR 0001.

## Considered Options

- Ship only the open-licence fonts and download the other two from a private place: two install paths to maintain.
- Swap Lovelo and Gabriola for open-licence lookalikes: the images would no longer match the team's existing designs.

## Consequences

Admins need npm access to the private package. Confirm the Lovelo and Gabriola licences allow team use before the first release.

## Distribution (update)

No npm publish: private npm packages need a paid plan. Admins run `npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git init` with read access to this private repo; skills pin a git tag (`#v0.1.0`). Replaces the private-npm distribution.
