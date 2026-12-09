# 0007. Preflight `cirg check` and a local browser form for credentials

Status: partly superseded by ADR 0017 (the preflight `cirg check` stays; the local browser form is removed)

Step 1 of every skill is `npm run cirg:check <skill>` (the CLI is installed in the working folder by `init`), returning JSON of missing/invalid variables (with a cheap live test call). If any are missing the skill stops, tells the admin which `cirg auth <service>` to run, and re-checks. Every `cirg` command also fails with the same machine-readable "missing credential" error as a backstop.

`cirg auth <service> --form` starts a one-shot server on 127.0.0.1, opens a browser form with password fields and "where to find this" links, writes `.env`, verifies, closes, and prints only "saved and verified". A hidden terminal prompt is the fallback when no browser is available. Chat input is never used for secrets: anything typed in chat reaches the transcript and the model provider.

Rejected: MCP elicitation server (contradicts the no-MCP decision, limited agent support); the skill reading `.env` itself (exposes secrets to the model).
