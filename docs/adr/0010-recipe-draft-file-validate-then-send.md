# 0010. Recipe drafts are written to a file, validated in code, then sent

Status: accepted

The model writes `results/drafts/<slug>.json` (body blocks, SEO title, meta description, focus keyphrase, slug, categories, tags, FAQ, recipe-card fields), which the admin can read first. `cirg wp validate` checks well-formed block markup, required fields, SEO length limits, and that every internal link exists in the link index. `cirg wp create-draft <file>` re-validates and sends via the plugin ability (ADR 0004). Validation errors go back to the model to fix, so a bad post never reaches WordPress. `results/` is gitignored.

Rejected: pass-through with no validation (errors surface in WordPress or not at all).
