# Start here

Four things you can ask your AI agent to do for Cook It Real Good. Open this folder in your agent (Claude Code, Cursor, Codex and so on) and type the phrase in quotes. Nothing goes live on the website until you press Publish yourself.

## The usual order for one recipe

| Step | You say | What happens | Where the result lands |
| --- | --- | --- | --- |
| 1. Pick a keyword | "do keyword research" | Checks the keywords you set to **AI Processing** in Notion, shows difficulty and searches per month, and writes them back only after you say yes | `results/keywords/` (a table you can read), then Notion |
| 2. Draft the post | "draft a post for this recipe", then send the recipe document (see `RECIPE-INPUT.md`) | Asks a few short questions, writes the article in our house style and saves it as a **draft** in WordPress | `results/drafts/<slug>.json`, then a link to the WordPress draft |
| 3. Make the images | "make the images for this folder of photos" (see `PHOTO-GUIDE.md`) | Picks the best photo for each of the eight images, shows you its choices, then makes them | `results/images/<recipe>/` |
| 4. Review and publish | Work through `PUBLISH-CHECKLIST.md` in WordPress | You add photos, read the draft and press Publish | WordPress |

First time here, or something is missing? Say **"set me up"**.

## What each step needs from you

- **Keyword research:** In Notion, set Keyword Status to **AI Processing** on the keywords you want checked. It costs about 20 cents of DataForSEO credit per run.
- **Recipe draft:** A finished, tested recipe in the team layout, and the focus keyphrase (the search phrase the post should rank for). The agent suggests one if you are unsure.
- **Images:** A folder of your photos. One recipe: photos directly inside. Several recipes: one subfolder per recipe, named after the recipe.

## Two ways to add your passwords

You need Notion, DataForSEO and WordPress details once. Choose one way. Never paste a secret into the chat.

**Way 1: the browser form (easiest).** In a terminal inside this folder, run one command. A form opens, you type the secrets there, each account is checked and saved, and the form closes by itself when everything is connected:

```bash
npm run cirg:auth
```

That connects every account that is not set yet, in one form. Fill in one and press its own **Save** button, or fill in several and press **Save all**. To do just one or two, name them:

```bash
npm run cirg:auth wp
npm run cirg:auth notion dataforseo
```

No browser (for example over SSH)? Add the flag after `--`: `npm run cirg:auth -- --terminal`. Without the `--`, npm drops it.

Your agent can also tell you which one is missing: say **"set me up"**. To see what is ready at any time, run `npm run cirg:doctor`.

**Way 2: edit the file yourself.** Copy `.env.example` to `.env` in this folder, then fill in the values. Each line has a comment saying where to find it.

```bash
cp .env.example .env
```

The DataForSEO login comes from the team lead through the password manager. Notion needs a connection with access to the keywords table: follow `NOTION-SETUP.md`. Your WordPress username and application password are your own; the site address is fixed, so there is nothing to type for it. `.env` stays on your computer and is never committed.

## Good to know

- Answer the agent's questions one at a time. It asks only what it cannot work out.
- The agent never invents quantities, times or steps. Anything it was unsure about is listed under **Please check** at the end. Read that list.
- Passwords are typed only into the browser form that opens. Never paste a secret into the chat.
- Stuck? See `TROUBLESHOOTING.md`.
