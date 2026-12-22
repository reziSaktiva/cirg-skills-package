# Connect Notion (about 5 minutes)

**Using Claude Code, Cursor or Codex? You can skip this page.** Say "connect notion": your agent asks for the link of the keywords table and has you sign in to Notion once (click **Allow** in the browser). Nothing to create or share, as long as your own Notion account can open the table. Use the steps below only with another agent, or if the sign-in does not work.

The keyword research skill reads and updates the keywords table in Notion. Notion only lets a tool see a table when you create a **connection** (an "integration") and add it to that table. Do the three steps below. Your agent does not need to see any of these values: you type them into the form your agent shows (say "connect notion").

If your team lead already gave you a Notion secret through the password manager, skip step 1 and 2, but still do step 3 and 4 (the table must have the connection added).

## 1. Create the connection

1. Open **notion.so/profile/integrations** (Notion: your name, top left, **Settings**, **Connections**, **Develop or manage integrations**).
2. Click **New integration**.
3. Name: `cirg`. Workspace: the Cook It Real Good workspace. Type: **Internal**. Click **Save**.
4. You must be allowed to create integrations in the workspace. If **New integration** is missing or says you have no access, ask a workspace owner to create it for you.

## 2. Allow it to read and write

On the integration's **Configuration** tab, under **Capabilities**, tick:

- **Read content**
- **Update content**
- **Insert content**

Then click **Show** next to **Internal Integration Secret** and copy it. It starts with `ntn_` or `secret_`. Treat it like a password: type it into the form your agent shows only, never into a chat message.

## 3. Give the connection access to the keywords table

This is the step people miss. A new connection can see nothing until you add it to the table.

1. In Notion, open the keywords table (the full page, not a small linked view).
2. Click **…** at the top right.
3. Click **Connections** (older Notion: **Add connections**), search for `cirg`, and select it. Confirm.
4. Check: the table's **…** menu, **Connections**, lists `cirg`.

If the table sits inside another page, add the connection to the table itself. Adding it to the parent page also works.

## 4. Copy the table ID

1. Open the keywords table as a full page.
2. Look at the address bar: `https://www.notion.so/<workspace>/<32 characters>?v=<more>`.
3. Copy the 32 characters before `?v=`. That is the **Keywords database ID**.

## 5. Save it and check

Say "connect notion" to your agent. A form opens in your browser: type the secret and the database ID there and press Save. The form checks them with Notion and saves them on your computer. Tell your agent you are done. Then ask "is everything ready?" and look for **Keyword research: READY**.

## Optional: a column for the trending month

Add a **Text** column named `Google Trend` (exactly like this). Keyword research writes the month with the most US searches into it, only when the cell is empty, and the recipe and roundup drafts read it to suggest the occasion (Christmas, summer and so on). Without it everything else still works. The month comes from Ahrefs, so it can differ from the Google Trends website.

## 6. Optional: a column for related keywords

To keep the related keywords you pick for each keyword in Notion, add one column to the table (once, by whoever manages the table):

- Name: `Related Keywords` (exactly like this)
- Type: **Text**

Without it, everything else still works and the related keywords stay in each keyword's `projects/<recipe>/keyword.md` only. If you pick related keywords and the column is missing, the agent tells you what to add.

## If the check fails

| Message | What it means | Fix |
| --- | --- | --- |
| Notion rejected the token | The secret is wrong or from a different integration | Copy the Internal Integration Secret again (step 2) |
| Notion cannot see that table | The connection was not added to the table, or the ID is not the table's | Do step 3, then check step 4 |
| The table is missing the column "Related Keywords" | The optional column for related keywords is not in the table | Add a Text column named `Related Keywords` (step 6) |
| Could not reach the service | No internet or a blocked network | Check your connection and try again |
