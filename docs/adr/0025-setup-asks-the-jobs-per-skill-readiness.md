# 0025. Setup asks which jobs the editor does; readiness is per chosen skill

Status: accepted

Editors do different jobs, so setup asks which ones each editor does: keyword research, recipe drafts, images from photos, short videos. It saves the answer in `cirg.json` (`skills`), using `cirg skills choose <jobs>`. Setup is done when every chosen skill is READY. The doctor checks only the chosen skills, shows the others as "not set up", and exits 1 when a chosen skill is not ready, so an agent or script can stop on it. The keys form asks only for the accounts the chosen jobs use. An editor adds a job later by saying "I also do videos".

Without this, a recipe writer would have had to get an Ahrefs key and an ElevenLabs key before the doctor said READY. Or the doctor would always say NOT READY for someone, and editors would learn to ignore it.

## Consequences

- With no `cirg.json`, or no known job in it, every skill counts as chosen. Installs from before this change keep their old verdict.
- `cirg.json` also remembers the agents set up in the folder (`agents`). The doctor uses it to check each agent's MCP config (ADR 0022).
