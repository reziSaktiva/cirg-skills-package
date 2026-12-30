# Start here

Six steps for one recipe, five of them things you ask your AI agent to do for Cook It Real Good (the sixth is yours: review and publish). Open this folder in your agent (Claude Code, Cursor, Codex and so on; in an app like T3 Code, the agent inside it) and type the phrase in quotes. Nothing goes live on the website until you press Publish yourself.

## The usual order for one recipe

| Step | You say | What happens | Where the result lands |
| --- | --- | --- | --- |
| 1. Pick a keyword | "do keyword research" | Takes the keywords you give it (typed or a CSV), checks them in Ahrefs, shows the ones that are worth writing about, and adds them to Notion only if you say yes | `output/keywords-research.md` (every keyword checked) and `projects/<recipe>/` for each approved one, then Notion if you choose |
| 2. Draft the post | "draft a post for this recipe", then send the recipe document (see `RECIPE-INPUT.md`) | Asks a few short questions, writes the article in our house style and shows it to you in chat. You approve it part by part (story, method, tips, FAQ, links, SEO) and can ask for changes in plain words. Then you choose a file type (md, doc or pdf) and whether to send it to WordPress as a **draft** | `output/<recipe>/article-draft.md` (or a doc or pdf), then a link to the WordPress draft if you said yes |
| 3. Make the images | "make the images for this recipe", with the photos in `footage/<recipe>/` (see `PHOTO-GUIDE.md`) | Picks the best photo for each of the eight images, shows you its choices, then makes them. If the recipe has an article draft, it then asks whether to set the images in the article (see below) | `output/<recipe>/images/` (every change is a new version; old ones are kept) |
| 4. Make the videos | "make the reel and story from this folder of raw videos", with the clips in `footage/<recipe>/side/` and `top/` | Reads the recipe, writes a step-by-step script for you to approve, makes a voice-over for the story, then cuts a reel (up to 100 seconds, with captions and music) and a story (up to 30 seconds, with the voice-over and subtitles) from your clips | `output/<recipe>/videos/` |
| 5. Make the full video | "make the full video for this recipe", with the same clips in `footage/<recipe>/side/` and `top/` | Reads the recipe, writes a script (one row per step) for you to approve, then cuts the 2 to 3 minute YouTube video (16:9) from your clips, steadied and colour graded, with the recipe's words as captions and music | `output/<recipe>/videos/full/` |
| 6. Review and publish | Work through `PUBLISH-CHECKLIST.md` in WordPress | You add any photos still missing, read the draft and press Publish | WordPress |

First time here, or something is missing? Say **"set me up"**.

## Setting the images in the article

After you approve the images, the agent asks "Do you want to set these images in the article?" You can also ask later: "set the images in the article".

1. Put your photos of the cooking steps in `footage/<recipe>/steps/`. They are optional: a missing one never stops anything.
2. Look at the preview of the whole article on your computer. It lists the photo spots still empty and the images not used. To move, swap or remove a photo, say so in your own words.
3. Say yes to add them to the WordPress draft. Nothing is sent before that, and you get the edit link at the end.

Only a draft is changed, never a published or scheduled post, and you still publish it yourself. It needs your WordPress login (say "connect wp"). With several recipes you are asked once, then see and approve each article separately.

## Not sure where a recipe is?

Ask the assistant. It is installed for everyone, so there is nothing to set up or choose, and it only reads: it never posts, edits or changes anything.

- "where is air-fryer-garlic-bread?" or "what's next for this recipe?": it lists the eight steps with `done`, `not started`, `by hand` (the cooked recipe is yours; putting the images into the draft shows as `done` once the agent has set them, and otherwise stays `by hand`) or `not tracked` (keyword research lives in Notion), says whether the article is live and what was already posted, then names the next step and asks before anything is done.
- "how did we do this month?", "which posts did best?" or "how did this reel do?": how posts did on Buffer, against the period before. Needs Claude Code, Codex or Cursor with Buffer connected (say "connect buffer"). Posts with under 100 views or impressions show their counts only, and a short note under the answer says where the numbers are weak (TikTok numbers look unreliable, Buffer stops refreshing a post after about 30 days).
- "find the <topic> article" or "how is the SEO of this article?": title, date, link and, with your WordPress login saved, the focus keyphrase and scores. If your account cannot read them, it says so and gives the public title and description.

It saves an answer only if you say "save this" (to `output/insights/`). It sees this folder, the site and Buffer, not another editor's local work.

## Where your work lives

Each recipe has one folder name, the focus keyword in lowercase with hyphens (like `air-fryer-garlic-bread`), used in three places:

- `footage/<recipe>/`: your raw photos, clips (`side/`, `top/`) and voice-over. The agent only reads them.
- `projects/<recipe>/`: the agent's working files (the keyword, the draft, the plans for images and videos).
- `output/<recipe>/`: the finished work. Images and videos keep every version in `v-1`, `v-2`, ... folders, so an older one is never lost.

`output/README.md` explains every file.

## What each step needs from you

- **Keyword research:** A list of keywords, typed in chat or in a CSV file (up to 25 per run). It uses Ahrefs credit, and the agent tells you the estimate and waits for your OK first. Step by step in `KEYWORD-RESEARCH.md`.
- **Recipe draft:** A finished, tested recipe in the team layout, the focus keyword (the search phrase the post should rank for) and the related keywords. The agent looks for them in your message, the recipe document and Notion, and asks only if none has them.
- **Occasion:** for recipe drafts and roundups the agent suggests one (Christmas, summer, all year) from when people search the keyword. You can pick another, type your own, or name it in your request.
- **Recipe roundup:** A theme (for example "salmon dinners"), the focus keyword and the related keywords. The agent proposes recipes already on the site, you add, remove and reorder them, and the approved list is saved to `output/<roundup>/recipe-list.md`. It then asks for your own story, writes the article, and you approve it part by part before it is saved as `output/<roundup>/article-draft.md` (or Word or PDF). It then asks whether to create a WordPress draft: only on your yes, with your own WordPress login, and never published. It gives you the edit link and the steps left for you (your photos, the featured image, preview, publish). It is a job of its own, apart from the recipe draft.
- **Images:** Your photos in `footage/<recipe>/`, named after the focus keyword. Several recipes: one folder each in `footage/`. Photos of the cooking steps, for the article, go in `footage/<recipe>/steps/`.
- **Videos:** Your raw clips in `footage/<recipe>/side/` and `footage/<recipe>/top/`, the final recipe, and an OK on the script before the voice-over is made. The agent asks which music track to use for the reel. The story voice-over is read by ElevenLabs, so setup also asks for the team's ElevenLabs API key and the brand voice ID (ask the team lead for them).

## Two ways to add your passwords

You need Notion, Ahrefs, WordPress and (for videos) ElevenLabs details once. Choose one way.

**Way 1: the form (easiest).** Say **"set me up"** (or **"connect wp"**, **"connect notion"**, **"connect ahrefs"**, **"connect elevenlabs"**). A form opens in your agent's chat or in its browser panel. If it can't, your agent gives you a link to open in your browser. Type your keys there and press **Save**. The keys go straight to a file on your computer, then your agent checks them with each service; you never type them in the chat, and your agent is told not to look at the form.

To see what is ready at any time, ask your agent "is everything ready?".

**Way 2: edit the file yourself.** Copy `.env.example` to `.env` in this folder, then fill in the values. Each line has a comment saying where to find it.

```bash
cp .env.example .env
```

The Ahrefs MCP key comes from the team lead through the password manager. Notion: with Claude Code, Cursor or Codex you just sign in to Notion when your agent asks (say "connect notion"); with another agent, make a connection with access to the keywords table: follow `NOTION-SETUP.md`. Posting to social media (Claude Code, Cursor or Codex): say "connect buffer" and click **Allow** when Buffer asks; the team lead sets up the Buffer account once, see `BUFFER-SETUP.md`. Your WordPress username and application password are your own; the site address is fixed, so there is nothing to type for it. `.env` stays on your computer and is never committed.

**The Ahrefs MCP is added for you.** When you install, each agent you chose gets its Ahrefs connection: Claude Code `.mcp.json`, Cursor `.cursor/mcp.json`, VS Code (Copilot) `.vscode/mcp.json`, Codex `.codex/config.toml`, Gemini CLI `.gemini/settings.json`, OpenCode `opencode.json`. No key is written into these files.

- **Claude Code:** reads the key from `.env`. Nothing extra: restart Claude Code.
- **VS Code (Copilot):** asks for the key the first time you use the Ahrefs tools and stores it itself. Paste it there.
- **Cursor, Codex, Gemini CLI, OpenCode:** cannot read `.env`, so the key must also be saved on your computer. Your agent offers to do it after you save the key ("May I save the Ahrefs key for your other AI apps?"). Say yes, then quit and reopen the agent. Nothing to type: it reads the key from `.env`. To undo it later, ask your agent to remove the Ahrefs key from your computer.
- **Windsurf:** has no project file, so add the server yourself: Windsurf, Settings, Cascade, MCP, add a remote server with the URL `https://api.ahrefs.com/mcp/mcp?tools=keywords-explorer,subscription-info` and the header `Authorization: Bearer ${env:AHREFS_MCP_KEY}` (let your agent save the key on your computer as above).

## Good to know

- Answer the agent's questions one at a time. It asks only what it cannot work out.
- The agent never invents quantities, times or steps. Anything it was unsure about is listed under **Please check** at the end. Read that list.
- Type passwords only into the form your agent shows, not into a plain chat message.
- Stuck? See `TROUBLESHOOTING.md`.
