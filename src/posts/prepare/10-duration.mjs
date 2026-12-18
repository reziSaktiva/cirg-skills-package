// A prepare step (runs before any target builds, so it must be quick and must not change the file): how long the video is,
// read from the file itself, so a target can apply a network's length rule (the Facebook Reel limit of 90 s).
// Sets state.seconds; images have none.
import { probe } from '../../video/ffmpeg.mjs';

export default async function duration(state) {
  if (state.output.kind !== 'video') return;
  const info = await probe(state.file);
  if (Number.isFinite(info?.duration)) state.seconds = info.duration;
}
