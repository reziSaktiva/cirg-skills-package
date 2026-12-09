# 0005. Shared secrets are handed out through the team password manager

Status: accepted for Ahrefs (was DataForSEO, replaced by 0016); superseded for Notion by 0015

Notion integration token and the Ahrefs API key are team-shared. The team lead stores them in the password manager; each admin types them into the credentials widget of the setup skill (ADR 0017), or into `.env` manually (see `.env.example`). Never via chat, email or git. The lead rotates them when someone leaves. WordPress credentials are per editor (ADR 0004). Notion uses a shared internal integration token, not per-admin OAuth.

Rejected: encrypted setup bundle (crypto flow to maintain); key-issuing endpoint (service to build and run) — revisit if the team grows or auditing is needed.
