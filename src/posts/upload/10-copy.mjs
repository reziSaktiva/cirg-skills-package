// An upload step (see README.md): runs only for an output that has a post to create, so a run that ends in a refusal or a
// duplicate warning makes no copy. A video over Buffer's sign-in limit (100 MB, ADR 0030) is posted as an upload copy:
// <type>-upload.mp4 in the version's folder, at most 95% of the limit (95 MB) with 128 kbps audio, which Instagram asks for.
// The version file is only read. A copy already there that fits is reused. When even the smallest copy would not fit, this
// step refuses and no post is made. Sets state.file, state.rel, state.name and state.bytes to the copy; 90-limit.mjs then
// checks the result.
import fs from 'node:fs';
import path from 'node:path';
import { probe, runFfmpeg } from '../../video/ffmpeg.mjs';
import { UPLOAD_LIMIT_BYTES, mb } from '../size.mjs';
import { unix } from '../../paths.mjs';

export const COPY_SHARE = 0.95;
export const AUDIO_BPS = 128_000;
const MIN_VIDEO_BPS = 150_000; // below this the picture is not worth posting
const SAFETY = [0.93, 0.8, 0.65]; // share of the size budget given to the bitrate: encoders overshoot, containers add overhead

export default async function uploadCopy(state) {
  const { output, limits } = state;
  const max = limits.uploadBytes ?? UPLOAD_LIMIT_BYTES;
  if (output.kind !== 'video' || state.bytes <= max) return;

  const target = Math.floor(max * COPY_SHARE);
  const name = `${output.id}-upload.mp4`;
  const file = path.join(output.dir, name);
  const use = () => {
    state.file = file; state.rel = unix(path.relative(state.cwd, file)); state.name = name; state.bytes = fs.statSync(file).size;
  };
  const tooBig = () => ({ refuse: `The ${output.label} is ${mb(state.bytes)} MB and Buffer takes ${mb(max)} MB or less through the sign-in. Even a smaller copy of it (${mb(target)} MB with sound) would not fit, so it is not posted. Shorten the video or ask for help.` });

  if (fs.existsSync(file) && fs.statSync(file).size <= target) {
    use();
    state.notes.push(`The ${output.label} is ${mb(output.bytes)} MB, over what Buffer takes, so this post uses the smaller copy ${name} (${mb(state.bytes)} MB) that was already made. The finished version is unchanged.`);
    return;
  }

  const info = await probe(output.file);
  const audio = info.hasAudio ? AUDIO_BPS : 0;
  const partial = path.join(output.dir, `${output.id}-upload.partial.mp4`);
  try {
    for (const safety of SAFETY) {
      const video = Math.floor((target * safety * 8) / Math.max(info.duration, 1)) - audio;
      if (video < MIN_VIDEO_BPS) return tooBig();
      const args = ['-y', '-i', output.file, '-map', '0:v:0', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-b:v', String(video), '-maxrate', String(video), '-bufsize', String(video * 2)];
      if (info.hasAudio) args.push('-map', '0:a:0', '-c:a', 'aac', '-b:a', String(AUDIO_BPS), '-ar', '48000');
      args.push('-movflags', '+faststart', '-f', 'mp4', partial);
      const r = await runFfmpeg(args);
      if (r.code !== 0) throw new Error(`The upload copy of the ${output.label} could not be made: ${r.stderr.trim().split('\n').pop()}`);
      if (fs.statSync(partial).size <= target) {
        fs.renameSync(partial, file);
        use();
        state.notes.push(`The ${output.label} is ${mb(output.bytes)} MB, over what Buffer takes, so this post uses a smaller copy, ${name} (${mb(state.bytes)} MB, 128 kbps sound), next to the version. The finished version is unchanged.`);
        return;
      }
    }
    return tooBig();
  } finally {
    fs.rmSync(partial, { force: true });
  }
}
