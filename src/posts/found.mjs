// The found file: what the agent read from Buffer (ADR 0027). The CLI never calls Buffer; it decides from this file.
//   { "account":  { "timezone": "America/New_York", ... },
//     "channels": [ { "id": "...", "service": "instagram", "name": "..." }, ... ],
//     "pinterestBoards": [ { "serviceId": "...", "name": "..." } ] }          (boards: only for Pinterest, ticket #126)
// Keys cirg does not know are kept and ignored, so a ticket that needs a new field only adds it here.
import fs from 'node:fs';
import path from 'node:path';

/** What the agent can be asked to read, by id. A target lists the ids it needs; the exit-5 answer is the union. */
export const NEEDS = {
  account: 'get_account: the account, with its time zone (save it as "account", keeping "timezone")',
  channels: 'list_channels: every connected channel (save "channels": id, service such as instagram or tiktok, name)',
  boards: 'get_channel for the Pinterest channel: its boards (save "pinterestBoards": serviceId, name)',
};

/** A sketch of the file for the exit-5 answer, so the agent knows what to save. */
export const FORMAT = {
  account: { timezone: 'IANA name, e.g. America/New_York' },
  channels: [{ id: 'channel ID', service: 'instagram | facebook | tiktok | youtube | pinterest', name: 'channel name' }],
  pinterestBoards: [{ serviceId: 'board ID', name: 'board name' }],
};

export function readFound(cwd, file) {
  if (typeof file !== 'string') throw new Error('--found needs the path of the found file, written as --found=<foundFile> (put -- before the flags: npm run cirg:posts -- plan <recipe> --found=<foundFile> --captions=<captionsFile>)');
  const full = path.resolve(cwd, file);
  if (!fs.existsSync(full)) throw new Error(`The found file ${file} does not exist. Read Buffer with your Buffer tools and save the result there first.`);
  let found;
  try { found = JSON.parse(fs.readFileSync(full, 'utf8').replace(/^﻿/, '')); } catch { throw new Error(`The found file ${file} is not valid JSON.`); }
  if (!found || typeof found !== 'object' || Array.isArray(found)) throw new Error(`The found file ${file} must be one JSON object with "account" and "channels".`);
  if (!Array.isArray(found.channels)) throw new Error(`The found file ${file} has no "channels" list. Read the channels with list_channels and save them as "channels".`);
  const channels = found.channels.map((c, i) => {
    if (!c || typeof c.id !== 'string' || typeof c.service !== 'string') throw new Error(`Channel ${i + 1} in the found file needs an "id" and a "service" (instagram, facebook, tiktok, youtube or pinterest).`);
    return { ...c, service: c.service.toLowerCase() };
  });
  return { ...found, channels };
}

/** The channels of one network in the found file. */
export const channelsOf = (found, service) => found.channels.filter((c) => c.service === service);

/**
 * The one channel to post to on a network, or { refuse } with the plain reason (none connected, or more than one).
 * `label` is how the editor knows the network ("Instagram").
 */
export function pickChannel(found, service, label) {
  const list = channelsOf(found, service);
  if (!list.length) return { refuse: `There is no ${label} channel in the found file. Connect ${label} in Buffer (the team lead does this: guides/BUFFER-SETUP.md), read the channels again and save them.` };
  if (list.length > 1) return { refuse: `There are ${list.length} ${label} channels in the found file (${list.map((c) => c.name ?? c.id).join(', ')}). Ask the editor which one, and keep only that one in the found file.` };
  return { channel: list[0] };
}
