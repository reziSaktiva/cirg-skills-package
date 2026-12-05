# GitHub access (once per computer)

Give the editor these steps, one at a time, each command in its own code block:

1. Accept the invite email from GitHub for the repository **cook-it-real-good-skill**. No email? Ask the team lead to invite their GitHub username (free account at github.com).
2. Install Git and the GitHub CLI.
   - Mac: `brew install git gh`
   - Windows (PowerShell): `winget install Git.Git` then `winget install GitHub.cli`
   Then close and reopen the terminal.
3. Sign in: `gh auth login` (choose GitHub.com, HTTPS, Login with a web browser), then `gh auth setup-git`.
4. Node 20 or newer from nodejs.org if `node --version` is older or missing.

Done when `gh auth status` says "Logged in".
