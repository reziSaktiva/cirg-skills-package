# Start here

Four things you can ask your AI agent to do for Cook It Real Good. Open this folder in your agent (Claude Code, Cursor, Codex and so on) and type the phrase in quotes. Nothing goes live on the website until you press Publish yourself.

## The usual order for one recipe

| Step | You say | What happens | Where the result lands |
| --- | --- | --- | --- |
| 1. Pick a keyword | "do keyword research" | Takes the keywords you give it (typed or a CSV), checks them in Ahrefs, shows the ones that are worth writing about, and adds them to Notion only if you say yes | `results/keywords/` (a table you can read and a results file), then Notion if you choose |
| 2. Draft the post | "draft a post for this recipe", then send the recipe document (see `RECIPE-INPUT.md`) | Asks a few short questions, writes the article in our house style and shows it to you in chat. You approve it part by part (story, method, tips, FAQ, links, SEO) and can ask for changes in plain words. Then you choose a file type (md, doc or pdf) and whether to send it to WordPress as a **draft** | `results/drafts/<slug>.md` (or a doc or pdf), then a link to the WordPress draft if you said yes |
| 3. Make the images | "make the images for this folder of photos" (see `PHOTO-GUIDE.md`) | Picks the best photo for each of the eight images, shows you its choices, then makes them | `results/images/<recipe>/` |
| 4. Review and publish | Work through `PUBLISH-CHECKLIST.md` in WordPress | You add photos, read the draft and press Publish | WordPress |

First time here, or something is missing? Say **"set me up"**.

## What each step needs from you

- **Keyword research:** A list of keywords, typed in chat or in a CSV file (up to 25 per run). It uses Ahrefs credit, and the agent tells you the estimate and waits for your OK first. Step by step in `KEYWORD-RESEARCH.md`.
- **Recipe draft:** A finished, tested recipe in the team layout, the focus keyword (the search phrase the post should rank for) and the related keywords. The agent looks for them in your message, the recipe document and Notion, and asks only if none has them.
- **Images:** A folder of your photos. One recipe: photos directly inside. Several recipes: one subfolder per recipe, named after the recipe.

## Two ways to add your passwords

You need Notion, Ahrefs and WordPress details once. Choose one way. Never paste a secret into the chat.

**Way 1: the browser form (easiest).** In a terminal inside this folder, run one command. A form opens, you type the secrets there, each account is checked and saved, and the form closes by itself when everything is connected:

```bash
npm run cirg:auth
```

That connects every account that is not set yet, in one form. Fill in one and press its own **Save** button, or fill in several and press **Save all**. To do just one or two, name them:

```bash
npm run cirg:auth wp
npm run cirg:auth notion ahrefs
```

No browser (for example over SSH)? Add the flag after `--`: `npm run cirg:auth -- --terminal`. Without the `--`, npm drops it.

Your agent can also tell you which one is missing: say **"set me up"**. To see what is ready at any time, run `npm run cirg:doctor`.

**Way 2: edit the file yourself.** Copy `.env.example` to `.env` in this folder, then fill in the values. Each line has a comment saying where to find it.

```bash
cp .env.example .env
```

The Ahrefs API key comes from the team lead through the password manager. Notion needs a connection with access to the keywords table: follow `NOTION-SETUP.md`. Your WordPress username and application password are your own; the site address is fixed, so there is nothing to type for it. `.env` stays on your computer and is never committed.

## Good to know

- Answer the agent's questions one at a time. It asks only what it cannot work out.
- The agent never invents quantities, times or steps. Anything it was unsure about is listed under **Please check** at the end. Read that list.
- Passwords are typed only into the browser form that opens. Never paste a secret into the chat.
- Stuck? See `TROUBLESHOOTING.md`.
