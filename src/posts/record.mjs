// buffer.json: what was created in Buffer for one version of one output, kept in that version's folder
// (output/<recipe>/<videos|images>/<output>/v-N/buffer.json). The shape is fixed here so later tickets only fill fields:
//   { "posts": [ {
//       "postId":      Buffer's post ID,
//       "target":      the cirg target id, e.g. "instagram-reel" (src/posts/targets/<id>.mjs),
//       "channelId":   the Buffer channel ID,
//       "network":     "instagram" | "facebook" | "tiktok" | "youtube" | "pinterest",
//       "type":        the post type on that network, e.g. "reel", "story", "post", "short", "regularVideo", "pin",
//       "status":      "draft" | "scheduled" | "sent" | "error",
//       "scheduledAt": ISO time the post is due, or null (not scheduled),
//       "via":         "buffer" | "youtube-studio" (the full video may be uploaded by hand when Buffer cannot carry it),
//       "file":        the file that was posted, relative to the version folder ("reel.mp4" or "reel-upload.mp4"),
//       "notes":       a plain sentence or null,
//       "createdAt":   ISO time the record was first written
//   } ] }
// Unknown keys on a post are kept. A post is identified by its postId: recording it again updates the same entry.
import fs from 'node:fs';
import path from 'node:path';
import { readJsonFile } from '../json.mjs';

export const STATUSES = ['draft', 'scheduled', 'sent', 'error'];
export const VIA = ['buffer', 'youtube-studio'];
export const RECORD_FILE = 'buffer.json';

export const recordFile = (versionDir) => path.join(versionDir, RECORD_FILE);

export function readRecord(versionDir) {
  const file = recordFile(versionDir);
  if (!fs.existsSync(file)) return { posts: [] };
  let rec;
  try { rec = readJsonFile(file); } catch { throw new Error(`${file} is not valid JSON, so the record was not changed. Fix or remove it first.`); }
  return { ...rec, posts: Array.isArray(rec?.posts) ? rec.posts : [] };
}

/** Adds the post, or updates the entry with the same postId. Returns the entry as saved. */
export function saveRecord(versionDir, entry) {
  const rec = readRecord(versionDir);
  const i = rec.posts.findIndex((p) => p.postId === entry.postId);
  const saved = i === -1 ? entry : { ...rec.posts[i], ...entry, createdAt: rec.posts[i].createdAt ?? entry.createdAt };
  if (i === -1) rec.posts.push(saved); else rec.posts[i] = saved;
  fs.writeFileSync(recordFile(versionDir), JSON.stringify(rec, null, 2) + '\n');
  return saved;
}
