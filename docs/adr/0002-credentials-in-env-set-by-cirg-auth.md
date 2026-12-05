# 0002. Credentials live in `.env`, written only by `cirg auth`

Status: accepted

No `.env` exists at install. When a skill needs a missing credential it tells the admin to run e.g. `npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git auth notion`. The command prompts with hidden input, writes `.env`, ensures `.env` is gitignored, and validates with a test call. The model never sees the secret, so it stays out of the transcript and the provider's context. Replaces connector/MCP auth.

Rejected: pasting secrets into chat; hand-editing `.env`; shared team secrets in the package.
