# 0012. Images: the agent writes a crop plan, the CLI applies it

For each source photo the agent looks at the image, proposes its photo type and output roles for one confirmation, and writes a crop plan (JSON: crop area and text placement per output, ingredient label positions). `cirg images apply` does the pixel work deterministically and writes `results/images/<recipe>/<role>.jpg` plus a contact sheet. Recipe name, category and ingredients come from `results/drafts/<slug>.json` when it exists. Bulk and single-photo runs share one flow. Brand fonts and logo ship in `skills/cirg-image-edit/assets/`; size and design specs live in the skill's `references/formats.md`, taken from the team's example images.

Rejected: the CLI choosing crops itself (no sense of the dish or where text fits); the agent editing pixels (not repeatable); one source photo for all roles (the team's examples use four different photos).
