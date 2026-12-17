# 0030. Posting through Buffer's MCP sign-in: drafts first, upload copies, no key

Editors post finished outputs to social networks through Buffer, with a new skill, `cirg-schedule-posts`, and Buffer's own MCP server (`https://mcp.buffer.com/mcp`), which `init` adds for Claude Code, Codex and Cursor when the editor chooses the **posts** job. The editor signs in to Buffer once in their agent, as for Notion (0027). The agent calls Buffer; `cirg` decides and checks every value: it picks the version (the newest `v-N` unless the editor names one), makes the upload copy, checks each caption and setting against the network's limits and prints the exact posts. The agent writes captions and titles from the recipe draft and keyword in the brand voice, and the editor approves them in chat before anything reaches Buffer.

- **Drafts first, never published at once.** A published post cannot be taken back: deleting it in Buffer does not remove it from the network, and one sign-in reaches every channel on the account. So the agent only creates drafts. It schedules a post (the channel's queue by default, or a time the editor names) only after the editor says "yes, schedule" for that post, having seen its text, channel and time. It never uses Buffer's "share now".
- **No Buffer key.** Buffer allows personal API keys for scripts, unlike Ahrefs (0022), but the sign-in needs no secret on disk. Its limit, 100 MB per file, is met with an **upload copy**: made only when a video is about to be posted, saved as `<type>-upload.mp4` in the version's folder, at most 95 MB, with 128 kbps audio (which Instagram asks for). The version itself never changes. If the copy is still over 100 MB, `cirg` stops and says so.
- **Team plan.** Five channels are over the Free plan's three, and Essentials has one user. The team lead owns one Team account, connects the channels (YouTube by its owner) and invites each editor, who signs in as themselves; a shared login would be a secret to pass around. The steps are in a guide in `guides/`.
- **Where each output goes.** Reel to Instagram Reel (shared to the grid), TikTok, YouTube Short and Facebook Reel; story to Instagram and Facebook Story (no caption); `pinterest` image to Pinterest, linking to the recipe's live article (it waits until the article is live), on the editor's default board saved in `cirg.json`; `instagram-post` image to the Instagram feed. Facebook Reels are skipped, with a note, when the reel is over 90 s (Facebook's limit). Covers are a frame from the hero shot where the network allows a frame (Instagram, TikTok, Pinterest); no network takes a separate cover image through Buffer.
- **Full video.** Buffer's help pages say YouTube Shorts only, but its API has a long-video type since 2026-11-24. The full video is first posted as an unlisted test through it; if that fails, the editor uploads it in YouTube Studio and the agent gives the title and description to paste.
- **AI-generated label off by default**, including stories with a synthetic voice-over: the footage is real. The editor can turn it on for a post.
- **A record per version.** Each posted version keeps its Buffer post IDs, channels and status in `buffer.json` in its version folder, so the agent warns before posting the same version twice and can say what is scheduled.
- **Offered after approval.** `cirg-create-short-videos`, `cirg-create-full-videos` and `cirg-image-edit` ask once, right after the editor approves the finished work, "Post these to social media?", naming the exact outputs, but only when the posts job is READY. On yes they hand over to `cirg-schedule-posts`. Keyword research, recipe draft and setup do not ask.
- **Readiness.** The doctor counts the posts job READY when the `buffer` server is in the agent's MCP file; the CLI cannot see the sign-in, so the agent confirms it by reading the Buffer account on first use. Other agents get NOT READY with "use Claude Code, Codex or Cursor".

## Considered Options

- A personal Buffer API key in `.env` so `cirg` uploads up to 1 GB: works for any size, but puts a key that can post publicly on every laptop. Kept as the route if the full video test succeeds and its file is too big.
- A public link (for example the WordPress media library) for big files: needs hosting and leaves the file public.
- Drafts only, scheduled by the editor in Buffer: safest, but every post needs a trip to the Buffer app.
- Captions from fixed templates in `cirg`: testable, but flat; the checks stay in code and the words get the editor's approval instead.
- A 90-second version of the reel for Facebook: a second video to edit for one network.
- Putting the posting steps in each content skill: three copies of the same rules.

## Consequences

Not yet tried in a real sign-in. Still to check: that the project-level MCP entry `init` writes gets Buffer's sign-in in each of the three agents, that each agent's shell can send the upload copy to Buffer's upload address, and that a 16:9 full video posts as a YouTube long video.
