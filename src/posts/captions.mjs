// The captions file: the words the agent wrote in the brand voice and the editor approved in chat. cirg only checks and uses
// them. One object keyed by target id; each value holds the fields that target uses (all targets: "text"; some also "title").
//   { "instagram-reel": { "text": "..." }, "youtube-short": { "title": "...", "text": "..." } }
// Keys for targets that are not being posted are ignored.
import fs from 'node:fs';
import path from 'node:path';
import { projectPath } from '../paths.mjs';

export const captionsFile = (recipe) => projectPath(recipe, 'posts', 'captions.json');

/**
 * The captions as an object keyed by target. A run whose targets all take no caption (stories) may have no file: `optional`
 * gives {} for the default file when it is not there. A file named with --captions must exist.
 */
export function readCaptions(cwd, recipe, flag, { optional = false } = {}) {
  if (flag !== undefined && typeof flag !== 'string') throw new Error('--captions needs the path of the captions file, written as --captions=<captionsFile>');
  const file = flag ?? captionsFile(recipe).split(path.sep).join('/');
  const full = path.resolve(cwd, file);
  if (!fs.existsSync(full) && optional && flag === undefined) return {};
  if (!fs.existsSync(full)) throw new Error(`There is no captions file (${file}). Write the captions in the brand voice, get the editor to approve them in chat, then save them there as { "<target>": { "text": "..." } }.`);
  let captions;
  try { captions = JSON.parse(fs.readFileSync(full, 'utf8').replace(/^﻿/, '')); } catch { throw new Error(`The captions file ${file} is not valid JSON.`); }
  if (!captions || typeof captions !== 'object' || Array.isArray(captions)) throw new Error(`The captions file ${file} must be one JSON object keyed by target, like { "instagram-reel": { "text": "..." } }.`);
  return captions;
}
