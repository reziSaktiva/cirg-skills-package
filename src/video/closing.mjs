// The full video's closing scene (ADR 0037): the like, subscribe, get notified and share card, then the Instagram and
// Facebook names, then the website over a darker picture. It is timed from the end of the video and is the same on every
// video, so its three parts ship as picture files (drawn by scripts/draw-closing-scene.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const CLOSING_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/cirg-create-full-videos/assets/closing');
/** The pictures' folder. CIRG_CLOSING_DIR points it at another one; the tests use it, so they never touch the shipped pictures. */
export const closingDir = () => (process.env.CIRG_CLOSING_DIR ? path.resolve(process.env.CIRG_CLOSING_DIR) : CLOSING_DIR);

// Each part: its picture file, where that goes in the 1920x1080 frame (measured from the team's Beef Stir Fry video) and
// when it is on screen, from `from` to `to` seconds before the end.
export const CLOSING = {
  card: { file: 'card.png', left: 78, top: 390, width: 288, height: 294, from: 12, to: 9 },
  social: { file: 'social.png', left: 16, top: 676, width: 936, height: 192, from: 8, to: 5 },
  website: { file: 'website.png', left: 460, top: 450, width: 1000, height: 170, from: 3, to: 0 },
};
// Movement, in seconds: the card grows from `popFrom` of its size and shrinks back to it, the names slide in from the left
// and fade out, the website fades in while the picture under it darkens to `darkness` less.
export const CLOSING_MOTION = { pop: 0.3, popFrom: 0.2, slide: 0.5, socialFade: 0.4, websiteFade: 0.5, darken: 1.5, darkness: 0.5 };

export const closingFile = (part) => path.join(closingDir(), CLOSING[part].file);
export const closingFiles = () => Object.keys(CLOSING).map(closingFile);
/** How long before the end the closing scene starts, in seconds: when its first part, the card, comes on. */
export const CLOSING_SECONDS = CLOSING.card.from;

/** The parts on screen `t` seconds into a video of `seconds`. */
export const closingAt = (t, seconds) => Object.keys(CLOSING).filter((k) => t >= seconds - CLOSING[k].from - 1e-6 && (CLOSING[k].to === 0 || t < seconds - CLOSING[k].to));

/**
 * How long before the end each part is whole on screen, in seconds, for the parts sheet: the middle of its time, or near
 * the end for a part that stays to the end (`to: 0`), when the picture under it has darkened.
 */
export const wholeBeforeEnd = () => Object.values(CLOSING).map(({ from, to }) => (to ? (from + to) / 2 : 0.5));

const startOf = (seconds, before) => (seconds - before).toFixed(4);

/**
 * The filters that darken the video labelled `v`, `seconds` long, under the website. They come before the logo is drawn,
 * which is not darkened. Returns { graph, v }.
 */
export function darkeningFilters({ v, seconds, rate, frame }) {
  const m = CLOSING_MOTION;
  const { from } = CLOSING.website;
  const start = startOf(seconds, from);
  return {
    v: 'darkened',
    graph: [
      `color=c=black:s=${frame.width}x${frame.height}:r=${rate}:d=${from},format=rgba,fade=t=in:st=0:d=${m.darken}:alpha=1,colorchannelmixer=aa=${m.darkness},setpts=PTS+${start}/TB[dark]`,
      `[${v}][dark]overlay=0:0:eof_action=repeat:enable='gte(t,${start})'[darkened]`,
    ],
  };
}

/** The filters that draw the card, the social names and the website on `v`. `addInput(args)` adds an input and returns its number. Returns { graph, v }. */
export function closingFilters({ v, seconds, rate, addInput }) {
  const m = CLOSING_MOTION;
  const at = (before) => startOf(seconds, before);
  const { card, social, website } = CLOSING;
  const graph = [];
  const picture = (part, length) => addInput(['-loop', '1', '-framerate', rate, '-t', String(length), '-i', closingFile(part)]);
  const during = (p) => `enable='gte(t,${at(p.from)})*lt(t,${at(p.to)})'`;

  const cardLength = card.from - card.to;
  const c = picture('card', cardLength);
  // The card's own size: full in the middle, popFrom at both ends, with the eased move of a pop.
  const pop = `(${m.popFrom}+${1 - m.popFrom}*(1-pow(1-clip(min(t,${cardLength}-t)/${m.pop},0,1),3)))`;
  graph.push(`[${c}:v]format=rgba,scale=w='trunc(${card.width}*${pop}/2)*2':h='trunc(${card.height}*${pop}/2)*2':eval=frame,setpts=PTS+${at(card.from)}/TB[card]`);
  graph.push(`[${v}][card]overlay=x='${card.left + card.width / 2}-w/2':y='${card.top + card.height / 2}-h/2':eval=frame:eof_action=pass:${during(card)}[carded]`);

  const socialLength = social.from - social.to;
  const s = picture('social', socialLength);
  graph.push(`[${s}:v]format=rgba,fade=t=out:st=${socialLength - m.socialFade}:d=${m.socialFade}:alpha=1,setpts=PTS+${at(social.from)}/TB[social]`);
  // Starts wholly off the left edge and eases to its place.
  const slide = `${social.left}-${social.left + social.width}*pow(max(0,1-(t-${at(social.from)})/${m.slide}),3)`;
  graph.push(`[carded][social]overlay=x='${slide}':y=${social.top}:eval=frame:eof_action=pass:${during(social)}[named]`);

  const w = picture('website', website.from);
  graph.push(`[${w}:v]format=rgba,fade=t=in:st=0:d=${m.websiteFade}:alpha=1,setpts=PTS+${at(website.from)}/TB[web]`);
  graph.push(`[named][web]overlay=${website.left}:${website.top}:eof_action=repeat:enable='gte(t,${at(website.from)})'[closed]`);
  return { graph, v: 'closed' };
}
