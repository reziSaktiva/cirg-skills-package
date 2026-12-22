// An approved roundup.json becomes a draft on the site through core REST (ADR 0035): a WP Recipe Maker List, then the post that
// embeds it. Only new items are created, always as drafts; nothing that exists is changed or deleted.
import fs from 'node:fs';
import path from 'node:path';

import { WP_URL } from '../services.mjs';
import { decode } from '../references/fetch.mjs';
import { createWp, basicAuth, unreachable, REJECTED } from '../wp/client.mjs';
import { setSeo } from '../wp/create.mjs';
import { LIST_TOKEN } from './validate.mjs';

const API = `${WP_URL}/wp-json/wp/v2`;
const EVERY_STATUS = 'publish,future,draft,pending,private';
const PHOTO_TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };

const editLink = (id) => `${WP_URL}/wp-admin/post.php?post=${id}&action=edit`;
const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function restClient(user, password) {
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
    if (!res.ok || !data) throw new Error(`The website refused (HTTP ${res.status}): ${data?.message ?? 'no readable answer'}`);
    return data;
  };
}

// Core REST takes category and tag IDs, not names. A name the site does not have is never created.
async function termIds(rest, kind, names = []) {
  const ids = [];
  for (const name of names) {
    const found = await rest(`${kind}?search=${encodeURIComponent(name)}&per_page=100&_fields=id,name`);
    const hit = found.find((t) => decode(t.name).toLowerCase() === name.toLowerCase());
    if (!hit) throw new Error(`The site has no ${kind === 'tags' ? 'tag' : 'category'} "${name}". Change or remove it in the article file. Nothing was sent.`);
    ids.push(hit.id);
  }
  return ids;
}

// The editor's own photo files go to the media library. One that cannot is reported, and its entry goes without it.
async function uploadPhotos(rest, items, cwd, warnings) {
  const photos = new Map(); // item index -> {id, url}
  for (const [i, it] of items.entries()) {
    if (!it.image || /^https?:\/\//i.test(it.image)) continue;
    try {
      const ext = path.extname(it.image).toLowerCase();
      if (!PHOTO_TYPES[ext]) throw new Error('only jpg, png, webp and gif photos can be uploaded');
      const name = path.basename(it.image, path.extname(it.image)).replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'photo';
      const media = await rest(`media?alt_text=${encodeURIComponent(it.name)}`, {
        method: 'POST',
        headers: { 'Content-Type': PHOTO_TYPES[ext], 'Content-Disposition': `attachment; filename="${name}${ext}"` },
        body: fs.readFileSync(path.resolve(cwd, it.image)),
      });
      photos.set(i, { id: media.id, url: media.source_url });
    } catch (e) {
      warnings.push(`The photo for "${it.name}" (${it.image}) was not uploaded: ${e.message}. Add it to the List entry yourself.`);
    }
  }
  return photos;
}

// Every data key is sent: the plugin reads them all, and drops an entry with no recipe ID or link without saying so.
const listItem = (it, i, photo) => {
  const ours = it.source === 'internal';
  return {
    uid: i,
    type: 'roundup',
    data: {
      type: it.source, id: ours ? it.recipeId : 0, link: ours ? '' : it.link, nofollow: '', newtab: '1',
      image: photo?.id ?? 0, image_url: photo?.url ?? '', credit: ours ? '' : it.credit,
      name: it.name, button: '', summary: `<p>${escape(it.summary.trim())}</p>`,
    },
  };
};

// Which entries did the List not keep?
function missingFrom(list, items) {
  const kept = list.list?.items ?? [];
  const has = (it) => kept.some((k) => (it.source === 'internal' ? Number(k.data?.id) === it.recipeId : k.data?.link === it.link));
  return { kept: kept.length, names: items.filter((it) => !has(it)).map((it) => it.name) };
}

export async function createRoundupDraft({ article, cwd, user, password }) {
  const rest = restClient(user, password);
  const { title, slug, items, seo } = article;
  const out = { status: 'draft', postId: null, listId: null, editUrl: null, seo: 'not set', warnings: [] };

  // Everything that can stop the run is checked before the first write.
  const taken = await rest(`posts?slug=${encodeURIComponent(slug)}&status=${EVERY_STATUS}&_fields=id`);
  if (taken.length) throw new Error(`The slug "${slug}" is already used by a post on the site (${editLink(taken[0].id)}). Choose another title and slug. Nothing was sent.`);
  const categories = await termIds(rest, 'categories', article.categories);
  const tags = await termIds(rest, 'tags', article.tags);
  const photos = await uploadPhotos(rest, items, cwd, out.warnings);

  // What a failed run leaves on the site is named, so the editor or admin can remove it.
  const left = [];
  if (photos.size) left.push(`The photos already uploaded stay in the Media library: ${[...photos.values()].map((p) => p.url).join(', ')}.`);
  let post;
  try {
    const list = await rest('wprm_list', {
      method: 'POST',
      json: {
        title,
        status: 'draft',
        list: {
          name: title, note: `Recipe list of the roundup "${title}".`, template: 'default', metadata_output: true,
          metadata_name: title, metadata_description: seo.meta_description,
          items: items.map((it, i) => listItem(it, i, photos.get(i))),
        },
      },
    });
    out.listId = list.id;
    left.unshift(`The draft List ${list.id} stays on the site; delete it in wp-admin (WP Recipe Maker, Manage, Lists) before trying again.`);

    const saved = missingFrom(await rest(`wprm_list/${list.id}?context=edit`), items);
    if (!saved.kept) throw new Error('The website saved the List with no recipes in it.');
    if (saved.names.length) out.warnings.push(`The List kept ${saved.kept} of ${items.length} recipes. Add these by hand: ${saved.names.join(', ')}.`);
    const embed = `<!-- wp:wp-recipe-maker/list {"id":${list.id}} -->\n[wprm-list id="${list.id}"]\n<!-- /wp:wp-recipe-maker/list -->`;
    post = await rest('posts', { method: 'POST', json: { title, slug, status: 'draft', categories, tags, content: article.content.replace(LIST_TOKEN, () => embed) } });
  } catch (e) {
    throw new Error([e.message, 'No post was made.', ...left].join(' '));
  }
  out.postId = post.id;
  out.status = post.status;
  out.editUrl = editLink(post.id);
  if (post.slug && post.slug !== slug) out.warnings.push(`The site changed the slug to "${post.slug}".`);

  // Yoast's fields are not on core REST: the same ability as the recipe draft sets them.
  await setSeo(createWp({ url: WP_URL, user, password }), post.id, seo, out);
  return out;
}
