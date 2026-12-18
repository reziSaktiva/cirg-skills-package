# Buffer upload: research notes

Accessed: 2026-12-17. Scope: how the editorial team could publish or schedule finished outputs (reel, story, full video, image roles) to social networks through Buffer, with the agent (Claude Code, Codex, Cursor) calling Buffer's MCP server and the `cirg` CLI preparing values from files, as for Ahrefs (ADR 0022) and Notion (ADR 0027). Nothing was signed up for, signed in to, or changed; only public docs were read.

Sources are Buffer's developer docs (developers.buffer.com, including the MCP server page, GraphQL type reference and changelog), Buffer's Help Center (support.buffer.com), Buffer's pricing and legal pages, Meta's and TikTok's developer docs where Buffer defers to them, and this repo's code and outputs. Where these disagree or say nothing, the note says "Unconfirmed" or "Conflict" and names what was checked. Developer docs were read as their `.md` versions (the docs site serves each page at the same path with `.md`).

## Key findings

1. **Buffer has an official remote MCP server at `https://mcp.buffer.com/mcp`.** It can read channels, browse the queue and drafts, schedule and edit posts, upload media, capture ideas and pull post analytics. "Most AI tools connect over OAuth, with no API key"; tools that only take a header can use `Authorization: Bearer <API key>` instead ([MCP server](https://developers.buffer.com/guides/integrations/mcp.md), [Other AI tools](https://developers.buffer.com/guides/integrations/other-ai-tools.md)). Buffer publishes setup for all three of our Tier 1 agents: Claude Code (`claude mcp add --transport http buffer https://mcp.buffer.com/mcp`, then `/mcp` to sign in), Codex CLI (`codex mcp add buffer --url https://mcp.buffer.com/mcp`, browser sign-in) and Cursor (Buffer plugin from the Cursor marketplace, OAuth) ([Claude](https://developers.buffer.com/guides/integrations/claude.md), [ChatGPT and Codex](https://developers.buffer.com/guides/integrations/chatgpt.md), [Cursor](https://developers.buffer.com/guides/integrations/cursor.md)). This is the same shape as Notion's MCP sign-in (ADR 0027).
2. **One sign-in reaches the whole Buffer account and can publish immediately.** There is no per-organization scoping. `create_post` can publish at once (`mode: shareNow`) and `delete_post` "cannot be undone"; Buffer itself says to leave the client's approval prompts on ([MCP server, Security considerations](https://developers.buffer.com/guides/integrations/mcp.md#security-considerations)). Deleting a post from Buffer does not remove it from the network it was published to ([Posts & Scheduling](https://developers.buffer.com/guides/posts-and-scheduling.md)).
3. **Local files can be posted through the MCP, but only up to 100 MB.** `upload_asset` takes a public `url`, a chat `attachment`, or a `file` on disk of up to 100 MB: the tool returns an upload URL and "the assistant's shell sends the whole file to that URL with one `PUT` within 30 minutes", so the shell must reach `uploads.buffer.com`. "Claude Code uploads files on your computer this way. For a larger file, give Claude a public URL of it" ([MCP asset tools](https://developers.buffer.com/guides/integrations/mcp.md#asset-tools), [Claude, Upload media](https://developers.buffer.com/guides/integrations/claude.md)). The upload service itself takes videos up to 1 GB through resumable tus uploads, and Buffer's own CLI (`buffer assets upload`) handles any supported size, but those need an API key, not the MCP sign-in ([Hosting Media](https://developers.buffer.com/guides/hosting-media.md)).
4. **Our reels are already over the MCP's 100 MB.** Measured locally: a 58.8 s reel is 113 MiB (about 16 Mbps video), a 64 s reel 105 MiB, a 29.9 s story 58 MiB. A 100 s reel at the same rate would be about 190 MiB, and a 2 to 3 min full video at 59.94 fps larger still. So the MCP file path covers stories but not most reels or the full video, unless we change encoding or use the API-key route or a public URL (Q3).
5. **YouTube through Buffer is officially Shorts only, but the API gained a long-video type three weeks ago. Conflict.** The Help Center says "Buffer currently supports _YouTube Shorts_ only. We do not support long-form YouTube videos at this time", with Shorts up to 3 min in exactly 1:1 or 9:16 ([YouTube Shorts with Buffer](https://support.buffer.com/articles/using-youtube-shorts-with-buffer-Jl8iR6jIck.md), [Troubleshooting video uploads](https://support.buffer.com/articles/troubleshooting-video-uploads-in-buffer-LK0CldlFNB.md)). The API changelog added `PostType.regularVideo` and `YoutubePostMetadataInput.type` on 2026-11-24, described as "short or regularVideo for YouTube. Defaults to short; it will become required" ([changelog](https://developers.buffer.com/changelog.md), [YoutubePostMetadataInput](https://developers.buffer.com/types/YoutubePostMetadataInput.md)). Whether a 16:9 full video can actually be published that way, and whether the MCP's `create_post` passes `metadata.youtube.type` through, is Unconfirmed.
6. **YouTube fields through Buffer:** title (≤100, no `<` `>`), description = the post `text` (≤5,000, no `<` `>`), `categoryId` (26 is Howto & Style), `privacy` (public, unlisted, private), `madeForKids`, `notifySubscribers`, `embeddable`, `license` and `isAiGenerated`. No custom thumbnail, no tags field, no playlist, no chapters field (chapters can only go in the description text) ([YoutubePostMetadataInput](https://developers.buffer.com/types/YoutubePostMetadataInput.md), [Character Limits](https://developers.buffer.com/guides/character-limits.md), [Sharing videos](https://support.buffer.com/articles/sharing-videos-through-buffer-LOe2p2rnAI.md)). Daily YouTube limit per channel: 1 post on Free, 5 on paid with an unverified Buffer email, 15 on paid with a verified one.
7. **No network accepts a separate cover image through Buffer.** Video thumbnails can only be a frame of the video (`metadata.thumbnailOffset` in ms), and only on Instagram, TikTok and Pinterest. `VideoAssetInput.thumbnailUrl` is rejected ([VideoAssetInput](https://developers.buffer.com/types/VideoAssetInput.md), [Scheduling Instagram](https://support.buffer.com/articles/scheduling-instagram-posts-reels-stories-and-notifications-3XA98S9Q5p.md)). Buffer's suggested workaround is to put the cover as the first frame of the video and pick that frame. So the `tiktok-cover` image role cannot be sent as a separate cover. Choosing a frame ("Custom video thumbnails") is not on the Free plan ([pricing and features](https://support.buffer.com/articles/buffer-pricing-and-features-6pJrOPuzIt.md)).
8. **Facebook Reels cap at 90 s, below our 100 s reel limit.** Buffer lists Facebook Reels at 3 to 90 s and Stories at 3 to 60 s ([Sharing videos](https://support.buffer.com/articles/sharing-videos-through-buffer-LOe2p2rnAI.md)), matching Meta's Reels API ("3 to 90 seconds") ([Meta Reels publishing](https://developers.facebook.com/docs/video-api/guides/reels-publishing/)). Instagram Reels (3 s to 15 min, ≤300 MB), TikTok (3 s to 10 min, ≤1 GB) and YouTube Shorts (≤3 min) all fit a 100 s reel. Story at ≤30 s fits Instagram and Facebook stories (3 to 60 s).
9. **Buffer exposes an AI-generated flag on YouTube, Instagram and TikTok (and X), not on Facebook or Pinterest.** The field is `isAiGenerated` on `YoutubePostMetadataInput`, `InstagramPostMetadataInput` and `TikTokPostMetadataInput` (added June 2026). `CreatePostInput.aiAssisted` is a separate Buffer-side "created with the help of AI" marker. Neither field is on `FacebookPostMetadataInput` or `PinterestPostMetadataInput` ([type reference](https://developers.buffer.com/types/PostInputMetaData.md), [changelog](https://developers.buffer.com/changelog.md)).
10. **Approval exists, but only on the Team plan.** Drafts are on every plan; "Approvals are available on the Team plan only". `CreatePostInput.needsApproval` submits a post for approval, "only valid when your posting policy on the target channel requires approval". Posts created through the API by a Collaborator are saved "as drafts awaiting approval" ([pricing and features](https://support.buffer.com/articles/buffer-pricing-and-features-6pJrOPuzIt.md), [CreatePostInput](https://developers.buffer.com/types/CreatePostInput.md), [What is Buffer's API?](https://support.buffer.com/articles/using-buffers-api-GtIYIQilz5.md)). The MCP's `create_post` lists `saveToDraft` but not `needsApproval` ([MCP server](https://developers.buffer.com/guides/integrations/mcp.md)).
11. **The API is a GraphQL API at `api.buffer.com`, on every plan including Free.** It launched publicly in May 2026. The legacy REST API (`api.bufferapp.com/1/`) is retired on 2027-02-01 ([legacy REST retirement](https://buffer.com/resources/legacy-rest-api-retired/), [REST migration](https://developers.buffer.com/guides/rest-migration.md)). Personal API keys are explicitly meant for "personal scripts, internal automations" ([Building Apps](https://developers.buffer.com/guides/building-apps.md)). Unlike Ahrefs (ADR 0022), Buffer's docs and CLI invite scripted use with a personal key.

## Q1. The Buffer MCP server

**Official server.** `https://mcp.buffer.com/mcp`, remote HTTP. "The only Buffer MCP endpoint is `https://mcp.buffer.com/mcp`" ([MCP server](https://developers.buffer.com/guides/integrations/mcp.md)).

**Connecting.**

| Agent | How Buffer documents it | Auth |
|---|---|---|
| Claude Code | `claude mcp add --transport http buffer https://mcp.buffer.com/mcp`, then `/mcp`, select Buffer, sign in | OAuth ([Claude](https://developers.buffer.com/guides/integrations/claude.md)) |
| Claude web/desktop | Buffer plugin from Claude's directory | OAuth |
| Codex CLI | `codex mcp add buffer --url https://mcp.buffer.com/mcp`; a browser window opens | OAuth ([ChatGPT and Codex](https://developers.buffer.com/guides/integrations/chatgpt.md)) |
| Cursor | Buffer plugin in the Cursor marketplace or Customize page | OAuth ([Cursor](https://developers.buffer.com/guides/integrations/cursor.md)) |
| Others (header-capable) | Server URL plus `Authorization: Bearer YOUR_API_KEY` | API key ([Other AI tools](https://developers.buffer.com/guides/integrations/other-ai-tools.md)) |

Buffer also lists ChatGPT web, Notion custom agents, Muse, Manus, Grok, Antigravity, Raycast, Perplexity, n8n and Zapier ([Integrations](https://developers.buffer.com/guides/integrations.md)). Upload needs the `assets:write` scope. Anyone who connected before 2026-12-09 must reconnect to upload, and API keys must be created on or after 2026-12-03 to carry `assets:read` and `assets:write` ([MCP server](https://developers.buffer.com/guides/integrations/mcp.md#asset-tools), [Authentication](https://developers.buffer.com/guides/authentication.md)). Whether a project-level `.mcp.json`, `.cursor/mcp.json` or `.codex/config.toml` entry (what `cirg mcp install` writes) triggers the same OAuth flow as the documented commands is Unconfirmed; Buffer documents only the commands and plugins.

**Tools** (all from [MCP server](https://developers.buffer.com/guides/integrations/mcp.md)):

| Group | Tools | Notes |
|---|---|---|
| Account | `get_account` | Organizations, plan limits, account timezone and its current local time (for turning "tomorrow 5pm" into a timestamp) |
| Channels | `list_channels`, `get_channel` | `get_channel` returns posting schedule, queue status, timezone, Pinterest boards (`metadata.boards[].serviceId`), Instagram reminder settings |
| Posts | `list_posts`, `get_post`, `create_post`, `edit_post`, `delete_post` | Status filter: `draft`, `needs_approval`, `scheduled`, `sending`, `sent`, `error`. Each post carries `allowedActions` |
| Analytics | `get_aggregated_post_metrics`; `includeMetrics` on `list_posts`/`get_post` | Metrics refresh once a day; Free plan window must start within the last 31 days |
| Ideas | `list_ideas`, `list_idea_groups`, `create_idea` | An idea does not schedule or publish anything |
| Assets | `upload_asset`, `upload_client_file`, `list_assets` | See Q3 |
| Templates | `list_post_templates`, `get_post_template`, `create_post_template`, `update_post_template`, `delete_post_template` | |
| Prompt | `review_weekly_posts` | Reviews this week's scheduled posts by channel |

`create_post` parameters: `channelId`, `schedulingType` (`automatic` or `notification`), `mode` (`addToQueue` default, `shareNow`, `shareNext`, `customScheduled` with `dueAt`), `text`, `dueAt`, `tagIds`, `assets`, `metadata` (keyed by service), `saveToDraft`, `ideaId`, `draftId`. Minimums per network: Instagram needs media plus `metadata.instagram.type` (a single feed video must be `reel`); Facebook needs `metadata.facebook.type`; TikTok needs an image or video; Pinterest needs an image plus `metadata.pinterest.boardServiceId`; YouTube needs a video plus title and category in `metadata.youtube`. `edit_post` replaces whole objects (`assets`, a service's metadata object) rather than merging them, and sending a `mode` reschedules the post.

**Rate limits.** MCP calls share one budget with all the user's API keys (15-min, 24-h and 30-day windows; see Q2). Tool responses carry the remaining quota; past the limit a `429` with `Retry-After` ([MCP server, Rate limits](https://developers.buffer.com/guides/integrations/mcp.md#rate-limits)).

**Unofficial servers.** Buffer warns that "A one-click install from a third-party list is worth opening and reading before you trust it." Examples found: `ahernan2/buffer-mcp` on GitHub (built on the GraphQL API with a `BUFFER_ACCESS_TOKEN`, 4 stars, last push 2026-03-14, per `gh api`) and `@damusix/buffer-mcp` on npm (1.0.0, last modified 2026-05-25, per `npm view`). Directory listings (Composio, Activepieces, glama, mcpservers.org) also exist. None are Buffer's, all predate the official asset tools, and none is needed now that the official server exists.

## Q2. Buffer's current API, auth, limits and terms

- **API.** GraphQL, single endpoint `https://api.buffer.com`, always POST ([Introduction](https://developers.buffer.com/guides/introduction.md)). Public launch May 2026 ([legacy REST retirement post](https://buffer.com/resources/legacy-rest-api-retired/)); the changelog starts 2026-01-28 ([changelog](https://developers.buffer.com/changelog.md)). The docs do not call the core API beta. Some parts are labelled experimental or early preview (Notes, Tags, Content Items, Team Members, post metrics, engagement/comment replies) ([API index](https://developers.buffer.com/index.md), [What is Buffer's API?](https://support.buffer.com/articles/using-buffers-api-GtIYIQilz5.md)).
- **Legacy API.** The old REST API is retired on 2027-02-01, with brownouts on 2026-11-11 and 2026-12-09 ([legacy REST retirement](https://buffer.com/resources/legacy-rest-api-retired/)). Registration of new apps on the legacy API reportedly closed on 2019-10-14; the page that says so (dev.buffer.com) returned 401, so this is Unconfirmed.
- **Auth.** A personal API key from Settings → API, sent as `Authorization: Bearer`. It "can access all organizations and channels in your account"; there is no per-organization scoping. OAuth 2.0 Authorization Code with PKCE is for app clients that act for other Buffer users; access tokens last 3600 s and refresh tokens are single-use ([Authentication](https://developers.buffer.com/guides/authentication.md), [Building Apps](https://developers.buffer.com/guides/building-apps.md)).
- **Rate limits** ([API limits](https://developers.buffer.com/guides/api-limits.md)):

  | | Free | Essentials | Team |
  |---|---|---|---|
  | 15-min | 150 | 450 | 1,500 |
  | 24-h | 600 | 1,800 | 6,000 |
  | 30-day | 1,000 per channel, up to 3,000 | 3,000 per channel, up to 30,000 | 10,000 per channel, up to 100,000 |

  Uploads have their own limit: 30 a minute and 300 an hour per account. Paid API credits (bundles of 1,000) cover requests past the 24-h and 30-day limits, never the 15-min one. **Conflict on key counts:** the developer docs say 1 / 3 / 5 API keys per plan, while the Help Center and pricing page say 5 on every plan ([What is Buffer's API?](https://support.buffer.com/articles/using-buffers-api-GtIYIQilz5.md), [pricing](https://buffer.com/pricing)). For one editor posting a few items a day, every plan's limits are far above our need.
- **Terms.** The Terms of Use grant a "revocable license to internally use the API in connection with the Service", subject to rate limits, throttling, reasonable use and Buffer's monitoring and logging (sections 6.1 to 6.3). The prohibited-conduct section bars using the Service through "any engine, software, tool, agent, device, or mechanism ... other than the software or search agents provided by Buffer" ([Buffer legal](https://buffer.com/legal)). Read together with Buffer's own MCP server, CLI ("Built for developers and AI agents") and docs promoting personal keys for automation, agent use through these official routes is sanctioned. Reading the prohibition as covering them would be a stretch, but that reading is an inference, not a Buffer statement. App terms (no "Buffer" in product names, no logo without approval) only matter if we ship an app client ([Building Apps](https://developers.buffer.com/guides/building-apps.md)).
- **Buffer CLI.** `npm install -g @bufferapp/cli`, `buffer init` stores a key (or `BUFFER_API_KEY` env), `buffer doctor`, `buffer posts create --json ... --dry-run`, `buffer assets upload`, and `buffer context` prints agent skill files ([Buffer CLI](https://developers.buffer.com/guides/cli.md)).

## Q3. Media: how a file reaches a post

Media must first be stored on Buffer and then attached by asset `id`. Attaching by URL in `assets` (`ImageAssetInput.url`, `VideoAssetInput.url`) is deprecated, removal 2027-04-14 ([Hosting Media](https://developers.buffer.com/guides/hosting-media.md), [changelog](https://developers.buffer.com/changelog.md)).

**Upload routes.**

| Route | Size | Needs | Fits us? |
|---|---|---|---|
| MCP `upload_asset` with `file` (agent shell sends one `PUT` to `uploads.buffer.com` within 30 min) | ≤100 MB | MCP OAuth with `assets:write`; shell can reach `uploads.buffer.com` | Stories yes; most reels and full videos no (sizes below) |
| MCP `upload_client_file` (MCP file-uploads extension) | ≤100 MB | Client support; in Claude only when added from the directory, file transfers on | Not Claude Code / Codex / Cursor as documented (Unconfirmed) |
| MCP `upload_asset` with `url` | Up to the type's limit (video 1 GB) | A public direct-download URL, no login, not a share/preview page | Needs hosting |
| tus upload to `https://uploads.buffer.com/uploads` (parts under 100 MB) or `buffer assets upload` | Video up to 1 GB | Personal API key with asset scopes | Yes, but a key on disk |

Supported types: images `jpg`, `png`, `webp`, `heic`, `avif` ... up to 10 MB; GIF 15 MB; video `mp4`, `mov`, `m4v`, `avi`, `webm` up to 1 GB; PDF 100 MB. An asset not attached within seven days is deleted; attached media on sent posts is kept two years ([Hosting Media](https://developers.buffer.com/guides/hosting-media.md)).

**Our file sizes.** Measured with the bundled ffmpeg: `reel.mp4` 58.8 s → 113 MiB (H.264 High 1080x1920 30 fps, ~16 Mbps video, AAC 194 kbps at 96 kHz); another reel 64 s → 105 MiB; `story.mp4` 29.9 s → 58 MiB (~16 Mbps, AAC 171 kbps). Encoder: libx264 `medium` CRF 18 (`src/video/render.mjs:94,342`); music mixed at `-b:a 192k` (`src/video/render.mjs:253`). The full video (59.94 fps, 2 to 3 min) has not been rendered yet; at CRF 18 it will be several hundred MB (estimate, Unconfirmed).

**Hosting options if URL-only.** Any host giving a direct, login-free HTTPS link: the WordPress media library on the team's own site, an S3/R2 bucket with a signed or public URL, or similar. Buffer refuses "share or preview" pages and some sites that block downloads (`422`) ([Hosting Media](https://developers.buffer.com/guides/hosting-media.md#upload-from-a-url)). Not evaluated further.

**Buffer-side processing.** Video "may be converted to MP4 encoded with H.264, at a maximum resolution of 1920 x 1080"; above 60 fps it is converted to 60; ProRes and raw formats are not supported ([Sharing videos](https://support.buffer.com/articles/sharing-videos-through-buffer-LOe2p2rnAI.md)). Our 1080x1920 and 1920x1080 at 30 or 59.94 fps are inside that.

**Limits per network in Buffer** (from [Sharing videos](https://support.buffer.com/articles/sharing-videos-through-buffer-LOe2p2rnAI.md), [Scheduling Instagram](https://support.buffer.com/articles/scheduling-instagram-posts-reels-stories-and-notifications-3XA98S9Q5p.md), [TikTok](https://support.buffer.com/articles/using-tiktok-with-buffer-oGEroY9Of2.md), [Pinterest](https://support.buffer.com/articles/using-pinterest-with-buffer-PB6dp33lMG.md), [YouTube Shorts](https://support.buffer.com/articles/using-youtube-shorts-with-buffer-Jl8iR6jIck.md), [image sizes](https://support.buffer.com/articles/ideal-image-sizes-and-formats-for-your-buffer-posts-JxHNGZFvf9.md)):

| Network / type | Video length | Video size | Other | Our output |
|---|---|---|---|---|
| YouTube Shorts | ≤3 min | ≤10 GB | Exactly 1:1 or 9:16 | reel fits; full video not a Short (see Q4) |
| Instagram Reel | 3 s to 15 min | <300 MB | 4:5 to 9:16, ≤1920 px wide; video <25 Mbps, audio <128 kbps | reel fits on length and size; our audio (171 to 194 kbps) is over the stated audio bitrate (whether Buffer transcodes or rejects is Unconfirmed) |
| Instagram Story | 3 to 60 s | <300 MB | Up to 10 items; 9:16 | story fits |
| Instagram feed image | | 8 MB | 3:4 to 1.91:1; outside the range → notification only | `instagram-post` 1080x1080 fits |
| Facebook Reel | 3 to 90 s | ≤1 GB | 9:16 recommended | reel up to 100 s does not always fit |
| Facebook Story | 3 to 60 s | ≤1 GB | One item; no caption | story fits |
| TikTok | 3 s to 10 min | ≤1 GB | ≥360 px; images ≤20 MB, up to 10 | reel fits |
| Pinterest | 4 s to 15 min | ≤1 GB | Image ≤10 MB; 1:1, 2:3, 4:5, 9:16 suggested | `pinterest` 1000x1500 (2:3) fits |

Daily posting limits per channel (Help Center): YouTube 1 (Free) / 5 / 15, TikTok 15, Pinterest 25 (5 with an unverified email), Facebook 35 per 24 h.

## Q4. Per-network fields: what the API/MCP can set

Fields from the GraphQL type reference ([PostInputMetaData](https://developers.buffer.com/types/PostInputMetaData.md) and the linked types). The MCP's `metadata` is "keyed by service"; that it accepts every field below is assumed from the docs' examples, not confirmed field by field.

**YouTube** ([YoutubePostMetadataInput](https://developers.buffer.com/types/YoutubePostMetadataInput.md)): `title` (required, ≤100), `categoryId` (required; 26 = Howto & Style), `privacy` (`public` default, `unlisted`, `private`), `madeForKids` (default false), `notifySubscribers` (default true), `embeddable`, `license`, `isAiGenerated`, `type` (`short` default, `regularVideo`). Description = post `text`, ≤5,000, no `<` or `>` ([Character Limits](https://developers.buffer.com/guides/character-limits.md)), so chapters (from the full-video notes: first `00:00`, at least three, each at least 10 s) go in the text. App only or not at all: custom thumbnail (not supported), tags, playlists, end screens, cards, captions file, scheduled publish time on YouTube's side (Buffer holds the post until `dueAt` instead). The Help Center says the category of a Short "cannot be customized through Buffer" in the composer; the API's `categoryId` contradicts this for API posts (Conflict, Unconfirmed which wins). Channel must be connected by the channel owner (not a Manager), and unverified YouTube channels cannot put external links in descriptions ([YouTube Shorts](https://support.buffer.com/articles/using-youtube-shorts-with-buffer-Jl8iR6jIck.md)).

**Instagram** ([InstagramPostMetadataInput](https://developers.buffer.com/types/InstagramPostMetadataInput.md)): `type` (`post`, `story`, `reel`; required), `shouldShareToFeed` (required; Reel in the main grid, cannot be changed after publishing), `firstComment`, `collaborators` (≤5, not stories), `geolocation`, `link` (Shop Grid), `audio` (validated Instagram audio for automatic Reels), `trialReelGraduationStrategy`, `isAiGenerated`, `stickerFields` (reminder-only). Cover: a frame only, via `metadata.thumbnailOffset` on the video asset; "You can't upload a separate image as a custom cover". Story caption, text, link, stickers and music on stories need notification publishing (finish in the Instagram app). Automatic publishing needs a Business or Creator account ([Scheduling Instagram](https://support.buffer.com/articles/scheduling-instagram-posts-reels-stories-and-notifications-3XA98S9Q5p.md)). Image `altText` and `userTags` go on the image asset ([ImageMetadataInput](https://developers.buffer.com/types/ImageMetadataInput.md)).

**TikTok** ([TikTokPostMetadataInput](https://developers.buffer.com/types/TikTokPostMetadataInput.md)): `title` (photo posts), `isAiGenerated`, `isBrandedContent`, `isBrandOrganic`. Caption = post `text`, ≤2,200 with a video. Cover: frame only (`thumbnailOffset`). Music and polls need notification publishing. Buffer warns that high-volume posting from "automations (Zapier, Make, n8n, AI agents, or the API)" leads to more zero-view posts and advises 1 to 3 a day ([TikTok](https://support.buffer.com/articles/using-tiktok-with-buffer-oGEroY9Of2.md)).

**Facebook** ([FacebookPostMetadataInput](https://developers.buffer.com/types/FacebookPostMetadataInput.md)): `type` (`post`, `reel`, `story`; required), `firstComment` (not on reels or stories), `linkAttachment` (not with media), `annotations`. Pages only (no professional profiles); Groups are notification only. No captions, links or music on stories; no custom thumbnail. A video title field exists in the composer; through the API the video asset's `metadata.title` is the likely carrier (Unconfirmed) ([Facebook](https://support.buffer.com/articles/using-facebook-with-buffer-jY1AM9fz2G.md), [VideoMetadataInput](https://developers.buffer.com/types/VideoMetadataInput.md)).

**Pinterest** ([PinterestPostMetadataInput](https://developers.buffer.com/types/PinterestPostMetadataInput.md)): `boardServiceId` (required; list from `get_channel`), `title` (≤100), `url` (destination link). Description = post `text`, ≤500. Secret boards are supported. One image or one video per pin; video cover by frame ([Pinterest](https://support.buffer.com/articles/using-pinterest-with-buffer-PB6dp33lMG.md)).

## Q5. Scheduling, drafts, approval and plans

- **Modes** ([ShareMode](https://developers.buffer.com/types/ShareMode.md), [Posts & Scheduling](https://developers.buffer.com/guides/posts-and-scheduling.md)): `shareNow` (publish now), `shareNext` (next free slot, jumping the queue), `addToQueue` (next slot of the channel's posting schedule; the default), `customScheduled` with `dueAt` (ISO 8601 with offset, in the future). `saveToDraft: true` keeps it as a draft that "will not be published until explicitly scheduled".
- **Automatic vs notification.** `automatic` = Buffer publishes; `notification` = a push reminder to the Buffer mobile app and a person posts by hand. Instagram, TikTok and YouTube accept both; Instagram personal profiles and Facebook Groups are notification only. A notification post shows "sent" when the reminder goes out, not when it is live.
- **Approval.** Team plan only. `needsApproval: true` on `createPost` submits for approval when the channel's posting policy requires it; Collaborators' API posts become drafts awaiting approval. The MCP's `list_posts` filters on `needs_approval`, but `create_post` does not list `needsApproval` (Unconfirmed whether it is accepted in `metadata` or elsewhere).
- **Plans** ([pricing and features](https://support.buffer.com/articles/buffer-pricing-and-features-6pJrOPuzIt.md), [pricing](https://buffer.com/pricing)):

  | | Free | Essentials | Team |
  |---|---|---|---|
  | Channels | 3 | per channel | per channel |
  | Price per channel per month (channels 1 to 10) | $0 | $6 monthly, $60 yearly | $12 monthly, $120 yearly |
  | Users | 1 | 1 | Unlimited |
  | Scheduled posts per channel | 10 | Unlimited (fair use 5,000) | Unlimited |
  | Drafts | Yes | Yes | Yes |
  | Approvals, custom permissions | No | No | Yes |
  | Pick a video frame as cover | No | Yes | Yes |
  | API and MCP | Yes | Yes | Yes |

  Price conflict: the pricing page card shows $5 and $10 a month for Essentials and Team, while the Help Center table shows $6 and $12 monthly ($60 and $120 yearly). The card figures are probably yearly prices divided by 12 (Unconfirmed). YouTube and TikTok publishing need the "new" plans, not legacy plans. The channels the team would need are YouTube, Instagram, Facebook Page, TikTok and Pinterest. That is five channels, which is over the Free plan's three.

## Q6. AI-generated content flags

- **Buffer exposes:** `isAiGenerated` on YouTube, Instagram, TikTok (and X) post metadata. Facebook and Pinterest have no such field. `aiAssisted` on the post is Buffer's own "created with the help of AI" marker, not a network label ([type reference](https://developers.buffer.com/types/CreatePostInput.md), [changelog](https://developers.buffer.com/changelog.md)).
- **What the networks do with it.** YouTube: maps to the altered/synthetic disclosure. A stock TTS narrator is not named on YouTube's must-disclose list (see `research_notes/YouTube full video/youtube_full_video.md` Q3, [YT Help 14328491](https://support.google.com/youtube/answer/14328491)). Whether Buffer's flag sets `status.containsSyntheticMedia` exactly is Unconfirmed. TikTok: its Content Posting API has `is_aigc`, which adds a "Creator labeled as AI-generated" tag, and TikTok says the label is for content "completely generated or significantly edited by AI"; labelling unaltered content is against its terms ([TikTok Direct Post](https://developers.tiktok.com/docs/en/content-posting-api-reference-direct-post), [TikTok AI-generated content](https://support.tiktok.com/en/using-tiktok/creating-videos/ai-generated-content)). That Buffer's flag maps to `is_aigc` is likely but Unconfirmed. Instagram: Meta's own rules for the "AI info" label were not checked here.
- Our videos are real footage; AI is used for the script, cut choices and (later) a TTS voice-over. Whether that is "AI-generated" for each network is a team call (open decision 9).

## Q7. Fit with this package

**How the work could split** (same pattern as ADR 0022/0027: the agent calls the MCP, the CLI decides the values):

1. `cirg publish plan <recipe>` (name illustrative) reads the newest `output/<recipe>/videos/<type>/v-N/` and `images/<type>/v-N/`, the cut plan, draft and keyword. It prints, per target, a JSON `posts` list: channel service, `type`, `text` (caption/description, with chapters for YouTube from the timeline), `title`, `categoryId`, `privacy`, `madeForKids`, `isAiGenerated`, `shouldShareToFeed`, `boardServiceId` placeholder, `thumbnailOffset`, file path, file size and checks (length vs network limit, size vs 100 MB, `<` `>` in YouTube text, character counts in UTF-16 units as Buffer counts them).
2. The agent calls `get_account` and `list_channels`/`get_channel` and saves the result to a found file. The CLI is run again with `--found=<file>` to map services to channel IDs and boards, as for Notion.
3. The agent uploads each file (`upload_asset` with `file` and a shell `PUT` if ≤100 MB; otherwise one of the routes below), then calls `create_post` with exactly the printed values. It uses **`saveToDraft: true`** (or `needsApproval` on Team), never `shareNow`.
4. The editor reviews the drafts in Buffer (or in chat from `get_post`) and schedules them there. Alternatively, after an explicit "yes, schedule" in chat, the agent calls `edit_post` with `customScheduled`/`addToQueue`.

**Files over 100 MB** (most reels, every full video). Options:
- (a) The CLI uploads with a personal API key (tus, any size to 1 GB) and prints asset IDs, while the agent still creates posts through the MCP. This needs a `BUFFER_API_KEY` in `.env`, which Buffer's docs allow for personal automation.
- (b) Lower the size: for example cap the video bitrate for upload copies, or AAC at 128 kbps, which Instagram's spec also wants.
- (c) Host the file and give `upload_asset` a public URL.
- (d) The editor drags the file into Buffer's composer and the agent fills only text and settings.

**Risks.**
- Publishing is public and effectively irreversible: deleting in Buffer does not remove a published post.
- `create_post` defaults to `addToQueue`, which publishes automatically at the next slot without further review.
- One OAuth sign-in reaches every organization and channel on the account.
- Agents' MCP approval prompts are the last check, and Buffer advises leaving them on.
- Agents must never use `shareNow` without the editor's explicit yes for that post.
- `edit_post` replaces whole objects and a stray `mode` reschedules.
- Notification posts show "sent" before they are live.
- The YouTube full video is not supported per the Help Center.
- The reel can be over Facebook's 90 s.
- TikTok reach drops with high-volume automated posting.
- Assets not attached within seven days are deleted.

## Open decisions for the team

1. **Route.** MCP-only with OAuth (no secret, but ≤100 MB files), API key in `.env` for uploads (any size, key on disk), or both? If both, does the CLI ever call Buffer, given that Buffer, unlike Ahrefs, allows scripted personal use?
2. **Approval gate.** Always create drafts and have the editor schedule in Buffer, or allow the agent to schedule after an explicit chat "yes" per post? Ban `shareNow` in the skill outright?
3. **Plan.** Free (3 channels, 10 queued posts each, 1 YouTube post a day, no frame-picked covers) is too small for five networks. Essentials (1 user) or Team (approvals, several users)? Who owns the Buffer account and connects the channels (YouTube must be connected by the channel owner)?
4. **Full video on YouTube.** Wait for Buffer to officially support long-form, test `type: regularVideo` on an unlisted post, or upload the full video to YouTube another way (YouTube Data API or Studio) and use Buffer only for Shorts and other networks?
5. **File size.** Make a smaller upload copy (lower bitrate, AAC 128 kbps at 48 kHz) so reels fit the MCP's 100 MB and Instagram's audio spec, or keep the master and upload through the API key or a URL?
6. **Facebook reel length.** Cut a ≤90 s variant for Facebook, skip Facebook Reels for long reels, or cap the reel at 90 s for all networks?
7. **Covers.** Since no network takes a separate cover through Buffer, should the video step put the `tiktok-cover`/cover image as the first frame (Buffer's workaround), pick a frame by `thumbnailOffset`, or leave covers to the editor in the app?
8. **Which outputs go where.** Reel → Instagram Reel (share to feed?), TikTok, YouTube Short, Facebook Reel; story → Instagram and Facebook Story (no caption either way); `pinterest` image → which board and destination link (the recipe URL?); `instagram-post` → feed. Confirm the mapping and the default schedule (queue slots vs set times).
9. **AI flag.** Set `isAiGenerated` on YouTube/Instagram/TikTok when a TTS voice is used, never (real footage), or let the editor choose per post?
10. **Captions and metadata.** Who writes captions, titles and hashtags: the CLI from the draft and keyword (tested rules) or the agent (model text the editor approves)? YouTube chapters in the description from the timeline: yes or no?
11. **Where the result is recorded.** Save Buffer post IDs and status per version (for example `output/<recipe>/videos/<type>/v-N/buffer.json`) so the agent does not post the same version twice?
12. **Agent support.** Verify in a real sign-in that a project-level MCP entry written by `cirg mcp install` gets the OAuth flow in Claude Code, Codex and Cursor, and that each agent's shell can `PUT` to `uploads.buffer.com`.

## Addendum: character limits (fetched 2026-12-17, for #123)

Source: Buffer's [Character Limits](https://developers.buffer.com/guides/character-limits.md) guide. **Instagram: 2,200 characters** for the post text and for the first comment ("Instagram | 2,200 | 2,200"); the page gives one figure for Instagram, none separate for Reels or Stories. Facebook 5,000. TikTok 2,200 with a video attached (4,000 for photo and text posts). Pinterest 500, with the pin title limited to 100. YouTube description 5,000 (not checked by Buffer: an overlong one is accepted and fails at publishing), title 100, and neither may contain `<` or `>`. Counting: UTF-16 code units; on Instagram each line break counts as 2, and an emoji or a bold or italic Unicode letter counts as 2. The Instagram figure is encoded in `src/posts/targets/instagram-reel.mjs`.
