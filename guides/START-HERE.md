# Start here

Four things you can ask your AI agent to do for Cook It Real Good. Open this folder in your agent (Claude Code, Cursor, Codex and so on) and type the phrase in quotes. Nothing goes live on the website until you press Publish yourself.

## The usual order for one recipe

| Step | You say | What happens | Where the result lands |
| --- | --- | --- | --- |
| 1. Pick a keyword | "do keyword research" | Checks the keywords you set to **AI Processing** in Notion, shows difficulty and searches per month, and writes them back only after you say yes | `results/` (a table you can read), then Notion |
| 2. Draft the post | "draft a post for this recipe", then send the recipe document (see `RECIPE-INPUT.md`) | Asks a few short questions, writes the article in our house style and saves it as a **draft** in WordPress | `drafts/<slug>.json`, then a link to the WordPress draft |
| 3. Make the images | "make the images for this folder of photos" (see `PHOTO-GUIDE.md`) | Picks the best photo for each of the eight images, shows you its choices, then makes them | `results/images/<recipe>/` |
| 4. Review and publish | Work through `PUBLISH-CHECKLIST.md` in WordPress | You add photos, read the draft and press Publish | WordPress |

First time here, or something is missing? Say **"set me up"**.

## What each step needs from you

- **Keyword research:** In Notion, set Keyword Status to **AI Processing** on the keywords you want checked. It costs about 20 cents of DataForSEO credit per run.
- **Recipe draft:** A finished, tested recipe in the team layout, and the focus keyphrase (the search phrase the post should rank for). The agent suggests one if you are unsure.
- **Images:** A folder of your photos. One recipe: photos directly inside. Several recipes: one subfolder per recipe, named after the recipe.

## Good to know

- Answer the agent's questions one at a time. It asks only what it cannot work out.
- The agent never invents quantities, times or steps. Anything it was unsure about is listed under **Please check** at the end. Read that list.
- Passwords are typed only into the browser form that opens. Never paste a secret into the chat.
- Stuck? See `TROUBLESHOOTING.md`.
