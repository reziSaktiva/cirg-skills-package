## Recipe drafts

- `output/<recipe>/article-draft.md`: the draft you review, with the article, SEO fields, categories, tags, FAQ and recipe card. It is `.docx` or `.pdf` if you chose that file type. A revision replaces it.
- `projects/<recipe>/draft/draft.json`: the agent's working copy. The WordPress draft and the file above are made from it, and the image skill reads the title, category and ingredients from it.

To make one, ask your AI agent: "draft a post for this recipe" and send the final recipe with its focus keyword. It is only sent to WordPress as a draft (never published) after you say yes.
