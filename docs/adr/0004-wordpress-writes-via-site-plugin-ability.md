# 0004. WordPress drafts are written through the existing site plugin ability

Status: accepted

`cirg wp create-draft` calls the `cirg/create-recipe-draft` ability (provided by the site plugin, installed once by the site admin) over REST. Auth is each editor's own WordPress application password from `.env` (`WP_USER`, `WP_APP_PASSWORD`; the site URL is fixed in code, see ADR 0015), set via `cirg auth wp`. This replaces the Claude Desktop `.mcpb` connector. The draft's author stays the editor; no shared service account.

Rejected: core REST + WPRM endpoints only (rebuilds recipe-card logic, riskier on production); shared service account (wrong author on posts).
