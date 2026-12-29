// Core REST with the editor's own application password (ADR 0035): what the roundup draft and the images of a recipe draft share.
import fs from 'node:fs';
import path from 'node:path';

import { WP_URL } from '../services.mjs';
import { basicAuth, unreachable, REJECTED } from './client.mjs';

export const API = `${WP_URL}/wp-json/wp/v2`;
export const EVERY_STATUS = 'publish,future,draft,pending,private';
const PHOTO_TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };

export const editLink = (id) => `${WP_URL}/wp-admin/post.php?post=${id}&action=edit`;

/** The title of a post read through REST, with or without context=edit. */
export const postTitle = (post) => post.title.raw ?? post.title.rendered;

/** -> rest(route, {method, json, headers, body}); throws a plain sentence, with `status` when the site answered. */
export function restClient(user, password) {
  const auth = basicAuth(user, password);
  return async (route, { method = 'GET', json, headers = {}, body } = {}) => {
    let res;
    try {
      res = await fetch(`${API}/${route}`, {
        method,
        headers: { Authorization: auth, Accept: 'application/json', ...(json && { 'Content-Type': 'application/json' }), ...headers },
        body: json ? JSON.stringify(json) : body,
      });
    } catch (e) {
      throw new Error(unreachable(e));
    }
    if (res.status === 401) throw new Error(REJECTED);
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw Object.assign(new Error(`The website refused (HTTP ${res.status}): ${data?.message ?? 'no readable answer'}`), { status: res.status });
    return data;
  };
}

/**
 * Puts one photo in the Media library -> {id, url, large}: the `file` as it is, or `data` (a JPEG made in memory). The file name
 * on the site is `name` plus the extension. `large` is the site's 1024px copy, when it made one.
 */
export async function uploadMedia(rest, { file, data, name = path.basename(file, path.extname(file)), alt }) {
  const ext = data ? '.jpg' : path.extname(file).toLowerCase();
  if (!PHOTO_TYPES[ext]) throw new Error('only jpg, png, webp and gif photos can be uploaded');
  const safe = name.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'photo';
  const media = await rest(`media?alt_text=${encodeURIComponent(alt)}`, {
    method: 'POST',
    headers: { 'Content-Type': PHOTO_TYPES[ext], 'Content-Disposition': `attachment; filename="${safe}${ext}"` },
    body: data ?? fs.readFileSync(file),
  });
  return { id: media.id, url: media.source_url, large: media.media_details?.sizes?.large?.source_url };
}
