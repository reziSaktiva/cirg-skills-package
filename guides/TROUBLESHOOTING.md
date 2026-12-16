# Troubleshooting

Find what you see, do the fix. For anything else, tell your agent **"set me up"** (never paste a password into the chat).

## Install and sign-in

| You see | Do this |
| --- | --- |
| `404`, `Not Found` or `repository not found` while installing | Check you are online, and that the install command was copied exactly (the repository is `cirg-skills-package`). Easiest: say "set me up" and the agent installs it |
| `command not found: npm`, `npx` or `node` | Install Node 20 or newer from nodejs.org, then close and reopen the terminal |
| Doctor says "Update available" | Say "update cirg". Your keys and work are kept. Quit and reopen the agent after |
| Doctor says the video tool cannot steady shaky shots or add subtitles (Mac) | Say "set me up": the agent installs Homebrew's ffmpeg-full (`brew install ffmpeg-full`, it asks first). Plain `brew install ffmpeg` is not enough: it has neither filter. No Homebrew? Get it from brew.sh or ask the team lead |
| The video tool (ffmpeg) is missing | Say "set me up": the agent runs the install again. On a work computer, a firewall or antivirus may block the download: ask IT to allow github.com |
| Not sure what is wrong | Run `npm run cirg:doctor`. It says READY or NOT READY for each job you chose and what to do |
| Doctor says "Ahrefs key not set" or "out of date" for Cursor, Codex, Gemini CLI or OpenCode | Say "save my Ahrefs key for my agents": the agent runs `npm run cirg:mcp -- env`. Then quit and reopen the agent. Already done? Quit and reopen the agent (it only sees the key after a restart) |
| A skill shows "not set up (not chosen)" | You did not pick that job in setup. Say "I also do <job>" and the agent adds it and connects what it needs |
| Notion says it cannot see the table | Add the connection to the table: `NOTION-SETUP.md`, step 3. Signed in to Notion in your agent instead? Your own Notion account must be able to open the table: ask the team lead to share it with you |
| The agent cannot use Notion after you signed in | Quit and reopen the agent, then say "connect notion" again. Codex: the agent runs `codex mcp login notion`. Claude Code: type `/mcp`, pick `notion`, Authenticate |
| `Missing script: "cirg:check"` (or any `cirg:` script) or `cirg: not found` when a skill runs | Run the install command again in this folder |
| The agent does not list the cirg skills | Make sure you opened the work folder itself in the agent, then quit and reopen it. Still missing? Say "set me up": the agent installs again for the agent you use |
| You use an app that runs agents (T3 Code, Conductor, Claude Squad and so on) and the skills or Ahrefs tools are missing | Start a new session in the app after setup, so the agent inside it loads them. Setup is for the agent inside the app (for example Claude Code or Codex), not the app itself |

## Credentials

| You see | Do this |
| --- | --- |
| A skill says a service is missing or invalid | Say "connect <service>" to your agent. A form appears in the chat; type your keys and press Save |
| `.env.example` is missing | Run the install command again. It adds the file. You can also say "set me up" to fill in all accounts in one form |
| The form did not appear, or Save did nothing | Tell your agent. If Save does not work in the chat form, the text is shown selected: press Ctrl+C (Cmd+C on a Mac), then press "I copied it". Your agent can also open the same form as a page in a browser |

## Working

| You see | Do this |
| --- | --- |
| Ahrefs tools are missing, or Ahrefs rejects the key | Check the key is an MCP key (not an API key) on a Lite plan or higher, say "connect ahrefs", then restart the agent so it loads the Ahrefs MCP. Ask the team lead |
| Ahrefs MCP shows an authorization error in Claude Code | The key helper could not run or found no key. Say "connect ahrefs" to save the key, make sure the cirg tool is installed in this folder (run the install command again), then restart Claude Code |
| Ahrefs tools are missing in Cursor, Codex, Gemini CLI or OpenCode | They cannot read `.env`. Say "save my Ahrefs key for my agents" (the agent asks first, then saves it on your computer), then quit and reopen the agent |
| ElevenLabs "rejected the API key" when connecting | Copy the key again whole from the team lead, and check it allows Text to Speech and Voices read. Then say "connect elevenlabs" |
| ElevenLabs "cannot find that voice" | The brand voice ID is wrong. Ask the team lead for it (Voices page, the voice, "...", Copy voice ID), then say "connect elevenlabs" |
| The agent says the references are missing or stale | Let it refresh them, or say "refresh the references" |
| "The website is not ready for automatic drafts" | Ask whoever manages the website to install the draft plugin |
| A slug already exists | Pick the variant title and slug the agent offers |
| An image role is left out | The photo kind for it was missing (see `PHOTO-GUIDE.md`). Add that photo and run the images step again |
| Brand fonts are missing | Run the install command again in this folder. Tell the team lead if it still fails |

## Updating

Say "update cirg" (the doctor tells you when a new version exists). Your passwords and work stay. This also refreshes these guides, so keep your own notes elsewhere. Then quit and reopen the agent.
