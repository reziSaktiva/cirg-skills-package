# Troubleshooting

Find what you see, do the fix. For anything else, tell your agent **"set me up"** (never paste a password into the chat).

## Install and sign-in

| You see | Do this |
| --- | --- |
| `repository not found` | Copy the install command again exactly (the repository is `cirg-skills-package`) and check you are online |
| `command not found: npm`, `npx` or `node` | Install Node 20 or newer from nodejs.org, then close and reopen the terminal |
| `command not found: git` | Install Git, then close and reopen the terminal |
| Not sure what is wrong | Run `npm run cirg:doctor`. It says READY or NOT READY for each skill and what to do |
| Notion says it cannot see the table | Add the connection to the table: `NOTION-SETUP.md`, step 3 |
| `Missing script: "cirg:check"` (or any `cirg:` script) or `cirg: not found` when a skill runs | Run the install command again in this folder |
| The skills menu closed and nothing was installed | Run the install command again and press space to select your agent, then Enter |
| The agent does not list the cirg skills | Make sure you opened the work folder in the agent and picked that agent in the menu. Run the install command again if unsure |

## Credentials

| You see | Do this |
| --- | --- |
| A skill says a service is missing or invalid | Run the `fix` command it shows, in this folder. A browser form opens; type the secret there |
| A skill says Notion can't see the table | Ask the team lead to share the table with the integration |
| `.env.example` is missing | Run the install command again. It adds the file. You can also run `npm run cirg:auth` to fill in all accounts in one form |

## Working

| You see | Do this |
| --- | --- |
| "No keywords are waiting" | In Notion set Keyword Status to **AI Processing** on the keywords you want, then ask again |
| The agent says the references are missing or stale | Let it refresh them, or say "refresh the references" |
| "The website is not ready for automatic drafts" | Ask whoever manages the website to install the draft plugin |
| A slug already exists | Pick the variant title and slug the agent offers |
| An image role is left out | The photo kind for it was missing (see `PHOTO-GUIDE.md`). Add that photo and run the images step again |
| Brand fonts are missing | Run the install command again in this folder. Tell the team lead if it still fails |

## Updating

Run the install command again in the same folder. Your passwords stay. This also refreshes these guides, so keep your own notes elsewhere.
