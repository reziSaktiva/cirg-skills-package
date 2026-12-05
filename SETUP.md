# Setting up the Cook It Real Good skills

For editors. About 15 minutes the first time. You need a Mac or Windows computer and Claude Code (desktop app or terminal).

## 1. Get access (once)

1. Send your GitHub username to the team lead. If you have no account, make a free one at github.com.
2. Open the invite email from GitHub (repository **cook-it-real-good-skill**) and click **Accept invitation**.

## 2. Install the tools (once)

Open **Terminal** (Mac) or **PowerShell** (Windows).

| Tool | Mac | Windows |
| --- | --- | --- |
| Node 20 or newer | download from nodejs.org | download from nodejs.org |
| Git | `brew install git` or install Xcode tools when asked | `winget install Git.Git` |
| GitHub CLI | `brew install gh` | `winget install GitHub.cli` |

Close and reopen the terminal afterwards. Check: `node --version` shows v20 or higher.

## 3. Sign in to GitHub (once)

```bash
gh auth login
gh auth setup-git
```

Choose **GitHub.com**, **HTTPS**, and **Login with a web browser**, then follow the steps.

## 4. Install the skills

Make a folder for your work and install into it:

```bash
mkdir cirg-work
cd cirg-work
npx -y git+https://github.com/reziSaktiva/cook-it-real-good-skill.git#v0.2.0 init
```

It should list four skills: cirg-image-edit, cirg-keyword-research, cirg-recipe-draft, cirg-setup.

## 5. Let Claude finish the setup

Open the **cirg-work** folder in Claude Code and type: **set me up**. Claude checks each skill and walks you through what is missing. A browser form opens for each password; type secrets only there, never in the chat. You will need:

- Your own WordPress username and an application password (Claude explains where to make it).
- The Notion and DataForSEO details from the team lead, through the password manager.

When Claude says everything works, ask for "keyword research", "draft a post for this recipe" or "make the images for this folder".

## Updating

When the team lead announces a new version, run the install command from step 4 again in the same folder. Your passwords stay.

## If something goes wrong

| You see | Do this |
| --- | --- |
| `repository not found` or `authentication failed` | Accept the GitHub invite (step 1), then repeat step 3 |
| `command not found: npx` or `node` | Install Node (step 2), reopen the terminal |
| `command not found: git` | Install Git (step 2), reopen the terminal |
| A skill says Notion can't see the table | Ask the team lead to share the table with the integration |
| Anything else | Tell Claude "set me up" and paste nothing secret |
