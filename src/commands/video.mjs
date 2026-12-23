import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildPlan, clock, completeBlocker, findFootageFolders, needsMusic, planDuration, recipeSlug, strayClipFolders, validatePlan, voiceoverName, musicPath, OWN_MUSIC_DIR, bundledMusic, musicChoices, MUSIC_LICENCE_WARNING, SFX_DIR, OUTPUTS } from '../video/plan.mjs';
import { probe } from '../video/ffmpeg.mjs';
import { addSound, clipSheet, partsSheet, pictureKey, renderOutput } from '../video/render.mjs';
import { shakeWarnings } from '../video/shake.mjs';
import { STEADY } from '../video/steady.mjs';
import { isWebsite } from '../video/captions.mjs';
import { captionFonts, FALLBACK, FONTS_DIR } from '../video/fonts.mjs';
import { alignWords, scriptWords, speak, subtitleCaptions, DEFAULT_VOICE_TOOL, VOICE_TOOLS } from '../video/voice.mjs';
import { loadEnv } from '../env.mjs';
import { FOOTAGE, PROJECTS, CUT_PLAN_FILE, dropVersion, latestVersion, newVersion, outputPath, projectPath, unix, findCompleteVideo, videoFile, videoWithoutSoundsFile } from '../paths.mjs';

// The cut plan and the clip contact sheets are working files: projects/<recipe>/videos/. Finished videos are
// versioned: output/<recipe>/videos/<type>/v-N/ holds <recipe>-<type>.mp4 (the complete video) and <recipe>-<type>-wo-sounds.mp4
// (no music, no voice-over) for each of reel, story and full, with what went into them in v-N/assets/.
const PLAN_FILE = CUT_PLAN_FILE;
// What the picture of a full-video version was made from, so choosing the music later only adds the sound.
const PICTURE_FILE = 'picture.json';
const usage = (what) => `Usage: cirg video ${what}`;
const planDir = (cwd, recipe) => path.join(cwd, projectPath(recipe, 'videos'));
const videoTypeDir = (cwd, recipe, name) => path.join(cwd, outputPath(recipe, 'videos', name));
/** The newest video of one type, or null when it was never made. */
export function latestVideo(cwd, recipe, name) {
  return findCompleteVideo(latestVersion(videoTypeDir(cwd, recipe, name)), recipe, name);
}

// A plan file, a folder with one (projects/<recipe>/videos), a recipe folder (projects/<recipe>), or projects/ itself.
function findPlans(target) {
  if (fs.statSync(target).isFile()) return [target];
  for (const direct of [path.join(target, PLAN_FILE), path.join(target, 'videos', PLAN_FILE)]) if (fs.existsSync(direct)) return [direct];
  return fs.readdirSync(target, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => path.join(target, e.name, 'videos', PLAN_FILE))
    .filter((f) => fs.existsSync(f))
    .sort();
}

const srtTime = (t) => {
  const ms = Math.round(t * 1000);
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
export const toSrt = (captions) => captions.filter((c) => c.text).map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`).join('\n');

// What made one version, kept next to it so it can be checked or made again.
function writeAssets(dir, p, name, sourceRoot, cwd) {
  const o = p.outputs[name];
  const assets = path.join(dir, 'assets');
  fs.writeFileSync(path.join(assets, PLAN_FILE), JSON.stringify(p, null, 2));
  if (o.captions?.length) {
    fs.writeFileSync(path.join(assets, 'captions.json'), JSON.stringify(o.captions, null, 2));
    fs.writeFileSync(path.join(assets, 'subtitles.srt'), toSrt(o.captions));
  }
  if (o.music) fs.copyFileSync(musicPath(cwd, o.music), path.join(assets, `music-${o.music}`));
  if (o.voiceover) fs.copyFileSync(path.join(sourceRoot, o.voiceover), path.join(assets, o.voiceover));
  const fx = [...new Set((o.sfx ?? []).map((x) => x.file))];
  if (fx.length) {
    fs.mkdirSync(path.join(assets, 'sfx'), { recursive: true });
    for (const f of fx) fs.copyFileSync(path.join(SFX_DIR, f), path.join(assets, 'sfx', f));
  }
}

async function plan({ args, flags, cwd }) {
  const given = args[0] ?? (fs.existsSync(path.join(cwd, FOOTAGE)) ? FOOTAGE : null);
  if (!given) throw new Error(usage('plan [footage-folder]   (one recipe with side/ and top/, or a folder of recipe folders; default footage/)'));
  const dir = path.resolve(cwd, given);
  if (!fs.existsSync(dir)) throw new Error(`Folder not found: ${given}`);
  const folders = findFootageFolders(dir);
  if (!folders.length) throw new Error(`No video clips found in side/ or top/ inside ${given} or its subfolders.`);
  const slugs = folders.map((f, i) => recipeSlug(f) || `recipe-${i + 1}`);
  const dupes = slugs.filter((s, i) => slugs.indexOf(s) !== i);
  if (dupes.length) throw new Error(`Two folders make the same recipe name (${[...new Set(dupes)].join(', ')}). Rename one.`);
  if (!flags.force) {
    const existing = slugs.filter((s) => fs.existsSync(path.join(planDir(cwd, s), PLAN_FILE)));
    if (existing.length) throw new Error(`A cut plan already exists for: ${existing.join(', ')}. Planning again would erase its choices. Use --force to start over.`);
  }
  const recipes = [];
  for (const [i, f] of folders.entries()) {
    const p = await buildPlan(f, cwd, slugs[i]);
    const outDir = planDir(cwd, p.recipe);
    // Starting over: drop the contact sheets of the old plan. Finished versions in output/ are never deleted.
    if (flags.force) fs.rmSync(path.join(outDir, 'frames'), { recursive: true, force: true });
    fs.mkdirSync(outDir, { recursive: true });
    const planFile = path.join(outDir, PLAN_FILE);
    fs.writeFileSync(planFile, JSON.stringify(p, null, 2));
    const stray = strayClipFolders(f);
    recipes.push({ recipe: p.recipe, planFile: path.relative(cwd, planFile), clips: p.clips.length, seconds: Math.round(p.clips.reduce((t, c) => t + c.duration, 0)), notes: p.notes, ...(stray.length ? { needsInput: stray.map((s) => `Clips in "${s}/" are neither side nor top. Ask what they are.`) } : {}) });
  }
  console.log(JSON.stringify({ recipes, nextStep: 'Run: npm run cirg:video -- frames <planFile>. View the contact sheets, fill outputs.reel.segments, outputs.story.segments and outputs.full.segments (the 16:9 full video) in the plan, then: npm run cirg:video -- apply <planFile or projects>' }, null, 2));
  return 0;
}

async function frames({ args, flags, cwd }) {
  const target = path.resolve(cwd, args[0] ?? PROJECTS);
  if (!fs.existsSync(target)) throw new Error(`Not found: ${args[0] ?? PROJECTS}. Run: npm run cirg:video -- plan <footage-folder>`);
  const plans = findPlans(target);
  if (!plans.length) throw new Error(`No ${PLAN_FILE} under ${path.relative(cwd, target) || '.'}. Run: npm run cirg:video -- plan <footage-folder>`);
  const results = [];
  for (const f of plans) {
    const p = JSON.parse(fs.readFileSync(f, 'utf8'));
    const out = [];
    // --rendered only makes sheets of the finished videos: the raw clips were already looked at.
    for (const c of flags.rendered ? [] : p.clips) {
      const sheet = path.join(path.dirname(f), 'frames', `${c.angle}-${path.parse(c.file).name}.jpg`);
      const { interval, scenes } = await clipSheet(path.resolve(cwd, p.sourceDir, c.angle, c.file), c, sheet);
      out.push({ clip: `${c.angle}/${c.file}`, seconds: c.duration, sheet: path.relative(cwd, sheet), secondsPerTile: interval, tilesPerRow: 6, sceneChangesAt: scenes });
    }
    if (flags.rendered) {
      // The newest finished videos, so the cuts can be checked by eye after `apply`.
      for (const name of Object.keys(OUTPUTS)) {
        const file = latestVideo(cwd, p.recipe, name);
        if (!file) continue;
        const info = await probe(file);
        const version = path.basename(path.dirname(file));
        const sheet = path.join(path.dirname(f), 'frames', `finished-${name}-${version}.jpg`);
        const { interval } = await clipSheet(file, info, sheet, { scenes: false });
        const entry = { clip: `${unix(path.relative(cwd, file))} (finished)`, seconds: info.duration, size: `${info.width}x${info.height}`, sheet: path.relative(cwd, sheet), secondsPerTile: interval, tilesPerRow: 6 };
        // The plan this version was made from (its assets keep a copy), for one picture per part with its subject.
        const made = path.join(path.dirname(file), 'assets', PLAN_FILE);
        const cut = fs.existsSync(made) ? JSON.parse(fs.readFileSync(made, 'utf8')).outputs?.[name] : null;
        const segs = cut?.segments ?? [];
        if (segs.length) {
          const partsFile = path.join(path.dirname(f), 'frames', `finished-${name}-${version}-parts.jpg`);
          entry.partsSheet = path.relative(cwd, partsFile);
          const { parts, perRow } = await partsSheet(file, segs, partsFile, OUTPUTS[name], cut.captions ?? [], cut.title);
          Object.assign(entry, { parts, partsPerRow: perRow });
        }
        out.push(entry);
      }
    }
    results.push({ recipe: p.recipe, clips: out });
  }
  console.log(JSON.stringify(results, null, 2));
  return 0;
}

/** The shake warnings for one rendered output (see shake.mjs); a failed check warns about nothing rather than failing the video. */
async function checkShake(p, name, source) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cirg-shake-'));
  try {
    return await shakeWarnings(p, name, source, tmp);
  } catch (e) {
    console.error(`Shake check failed for ${name}: ${e.message}`);
    return [`${name}: the shake check could not run (${e.message}), so shake was not checked.`];
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** The music question for a full video with no music set: the tracks that fit, the ways out when none does, and the licence warning to pass on word for word. */
function fullMusicAsk({ videoSeconds, tracks, licence }) {
  const length = clock(videoSeconds);
  const ownTrack = `the editor's own track (copy it into ${OWN_MUSIC_DIR}/ in the work folder first; it must be at least as long as the video, and gets no licence warning)`;
  const options = tracks.length
    ? `Tracks at least as long as the video (${length}): ${tracks.map((t) => `${t.file} (${t.length}${t.note ? `, ${t.note}` : ''})`).join('; ')}. Offer the editor up to three of them, leaving out any whose note says it is out of season now, or ${ownTrack}. Clip sound only ("music": false) only when the editor asks for it. Tell the editor, word for word: ${licence}`
    : `No bundled track is long enough for this ${length} video. Offer ${ownTrack} or the clip sound only ("music": false).`;
  return `The full video has no music yet, so only the video without sounds is made, not the complete video (the music replaces the clips' own sound; a track is never looped). ${options} Then set "music" on outputs.full in the plan and apply again: the same version gets its complete video.`;
}

const fileStamp = (file) => { const { size, mtimeMs } = fs.statSync(file); return `${size}:${mtimeMs}`; };

/** The record of the version's video without sounds, when that file is untouched and its picture is still the one the plan asks for; else null. */
function samePicture(dir, key, withoutSounds) {
  const file = path.join(dir, 'assets', PICTURE_FILE);
  if (!fs.existsSync(file) || !fs.existsSync(withoutSounds)) return null;
  try {
    const record = JSON.parse(fs.readFileSync(file, 'utf8'));
    return record.key === key && record.file === fileStamp(withoutSounds) ? record : null;
  } catch {
    return null; // an unreadable record only costs a full render
  }
}

async function applyOne(planFile, cwd, only, inPlace = false) {
  const p = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  const problems = validatePlan(p, only, cwd);
  if (problems.length) return { recipe: p.recipe, ok: false, problems };
  const source = path.resolve(cwd, p.sourceDir);
  if (!fs.existsSync(source)) return { recipe: p.recipe, ok: false, problems: [`The footage folder "${p.sourceDir}" was not found from here. Run this from the folder where you ran plan (the work folder), or plan again.`] };
  const written = [];
  const skipped = [];
  const failed = [];
  const waiting = []; // outputs whose complete video waits for music or a voice-over (the one without sounds is made)
  const fonts = captionFonts(cwd);
  const usedRoles = new Set(); // the font roles the rendered captions drew with (subtitles always have their bundled font)
  for (const name of Object.keys(OUTPUTS)) {
    if (only && !only.includes(name)) continue;
    const o = p.outputs?.[name];
    if (!o?.segments?.length) { skipped.push(name); continue; }
    if (o.voiceover && !fs.existsSync(path.join(source, o.voiceover))) { failed.push({ output: name, error: `The voice-over "${o.voiceover}" is not in ${p.sourceDir}. Put it there or set "voiceover" to null.` }); continue; }
    const blocker = completeBlocker(name, o);
    const typeDir = videoTypeDir(cwd, p.recipe, name);
    // A new version only for a revision. The newest version is reused when asked (`--in-place`: the agent's own fix) or when
    // it still waits for its complete video, so the editor never gets a version that was only a step on the way.
    const latest = latestVersion(typeDir);
    const reuse = latest && (inPlace || !findCompleteVideo(latest, p.recipe, name));
    const dir = reuse ? latest : newVersion(typeDir);
    fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
    const complete = blocker ? null : path.join(dir, videoFile(p.recipe, name));
    const withoutSounds = path.join(dir, videoWithoutSoundsFile(p.recipe, name));
    // Rendered under a partial name and moved into place, so a failed render never damages the files already there.
    const partial = (f) => f && f.replace(/\.mp4$/, '.partial.mp4');
    try {
      // The full video's silent file is its picture: when nothing in the picture changed, only the sound is added to it.
      const key = OUTPUTS[name].silentWithoutSounds ? pictureKey(p, name, source) : null;
      const kept = key && complete ? samePicture(dir, key, withoutSounds) : null;
      let made;
      if (kept) {
        const segments = o.segments.map((s, i) => ({ ...s, start: kept.segments[i].start, end: kept.segments[i].end }));
        made = { ...kept, segments };
        await addSound(p, name, source, withoutSounds, partial(complete), { segments, workDir: cwd });
        fs.renameSync(partial(complete), complete);
      } else {
        made = await renderOutput(p, name, source, partial(complete), { clipsDir: path.join(dir, 'assets', 'clips'), fonts, withoutSoundsFile: partial(withoutSounds), workDir: cwd });
        fs.rmSync(path.join(dir, 'assets', PICTURE_FILE), { force: true });
        for (const f of [complete, withoutSounds]) if (f) fs.renameSync(partial(f), f);
      }
      // Recipe captions (the full video) have their own bundled font, whatever the team fonts.
      for (const c of OUTPUTS[name].recipeCaptions ? [] : o.captions ?? []) {
        const style = c.style ?? 'step';
        if (isWebsite(c)) usedRoles.add(fonts.label === FALLBACK ? 'title' : 'label'); // without SF Pro it is a plain step caption
        else if (style === 'step' || (style === 'label' && c.prefix)) usedRoles.add('title');
        if (style === 'label') usedRoles.add('label');
      }
      // The version keeps the plan as it was cut: a shaky segment may have moved to a steadier stretch of its clip.
      const cutPlan = { ...p, outputs: { ...p.outputs, [name]: { ...o, segments: made.segments } } };
      writeAssets(dir, cutPlan, name, source, cwd);
      const shake = kept?.shake ?? [
        ...made.steadied.filter((s) => !s.steady).map((s) => `${name} segment ${s.segment} (${s.file}${s.subject ? `, ${s.subject}` : ''}): still shakes after steadying twice (shake ${s.after}, steady is ${STEADY.maxShake} or less). Use a stiller part of the clip or another shot.`),
        ...(await checkShake(cutPlan, name, source)),
      ];
      if (key && !kept) fs.writeFileSync(path.join(dir, 'assets', PICTURE_FILE), JSON.stringify({ key, file: fileStamp(withoutSounds), segments: made.segments, steadied: made.steadied, shake }, null, 2));
      const steadied = made.steadied.map((s) => ({ segment: s.segment, file: s.file, subject: s.subject, shakeBefore: s.before, shakeAfter: s.after, zoom: `${s.zoom}%`, steady: s.steady, ...(s.moved ? { movedTo: `${s.moved.to[0]}-${s.moved.to[1]}s (planned ${s.moved.from[0]}-${s.moved.from[1]}s)` } : {}), ...(s.rimLabels ? { rimLabels: true } : {}) }));
      if (blocker) waiting.push({ output: name, blocker });
      written.push({ output: name, version: path.basename(dir), ...(complete ? { file: unix(path.relative(cwd, complete)) } : {}), ...(withoutSounds ? { withoutSounds: unix(path.relative(cwd, withoutSounds)) } : {}), seconds: Math.round(planDuration(o.segments) * 10) / 10, captions: o.captions?.length ?? 0, music: o.music ?? null, ...(OUTPUTS[name].warnMusicLicence && o.music && bundledMusic(cwd).some((t) => t.file === o.music) ? { licence: MUSIC_LICENCE_WARNING } : {}), voiceover: o.voiceover ?? null, sfx: o.sfx?.length ?? 0, ...(steadied.length ? { steadied } : {}), ...(shake.length ? { shake } : {}) });
    } catch (e) {
      for (const f of [complete, withoutSounds]) if (f) fs.rmSync(partial(f), { force: true });
      if (!reuse) dropVersion(dir); // a failed render leaves no empty version behind; a version being fixed in place keeps its files
      failed.push({ output: name, error: e.message });
    }
  }
  const fullWaits = waiting.some((w) => w.output === 'full');
  const shortWaiting = waiting.filter((w) => w.output !== 'full');
  const noMusic = shortWaiting.filter((w) => needsMusic(w.output, p.outputs[w.output])).map((w) => w.output);
  const noVoice = shortWaiting.filter((w) => w.blocker.missing === 'voiceover').map((w) => w.output);
  const choices = fullWaits ? musicChoices(planDuration(p.outputs.full.segments), cwd) : null;
  const missingUsed = fonts.missing.filter((m) => usedRoles.has(m.role));
  const fontNote = missingUsed.length
    ? { fontsMissing: `Drawn in the stand-in font, not the team's: ${missingUsed.map((m) => `${m.font} (${m.use})`).join(', ')}. Tell the editor in one sentence; the licensed font files go in skills/cirg-create-short-videos/assets/fonts/ or ${FONTS_DIR}/ in the work folder (see skills/cirg-create-short-videos/references/fonts.md), then apply again.` }
    : {};
  // A moved shot shows other moments of its clip, and a steadied shot is zoomed in: both need a look on the parts sheet.
  const toCheck = written.flatMap((w) => (w.steadied ?? []).filter((s) => s.movedTo || s.rimLabels).map((s) => `${w.output} segment ${s.segment}${s.movedTo ? ` (moved to ${s.movedTo})` : ''}${s.rimLabels ? ` (rim labels, zoomed ${s.zoom})` : ''}`));
  const checkNote = toCheck.length ? { checkSteadied: `Check on the rendered parts sheet (frames --rendered) that these still show their subject clearly${written.some((w) => (w.steadied ?? []).some((s) => s.rimLabels)) ? ' and that the rim labels sit on the bowl (steadying zooms in about the centre: move the circle out by that share if not)' : ''}: ${toCheck.join('; ')}.` } : {};
  const shaky = written.filter((w) => w.shake).map((w) => w.output);
  const shakeNote = shaky.length ? { fixShake: `A shot still shakes or a cut jolts in: ${shaky.join(', ')} (see "shake"). Fix each in the plan (another part of the clip, or one shot instead of two) and apply again, unless the move is meant ("steady": false keeps a shot as filmed).` } : {};
  return { recipe: p.recipe, ok: !failed.length, written, skipped, failed, ...fontNote, ...shakeNote, ...checkNote, ...(waiting.length ? { waiting: waiting.map((w) => ({ output: w.output, reason: w.blocker.reason })) } : {}), ...(choices ? { musicChoices: choices } : {}), ...(waiting.length ? { askUser: `${fullWaits ? fullMusicAsk(choices) : ''}${fullWaits && shortWaiting.length ? ' ' : ''}${shortWaiting.length ? `The complete video is not made yet for: ${shortWaiting.map((w) => w.output).join(', ')} (only the video without sounds is). ${noMusic.length ? `No music yet on: ${noMusic.join(', ')}, which needs it (a reel always has music; a story only when it has no voice-over). Ask the editor which of three tracks each video should use, with no "No music" option unless they ask to go without (reel and story can differ; see skills/cirg-create-short-videos/assets/music/README.md), set "music" on that output in the plan ("music": false only when the editor chose no music on the reel). ` : ''}${noVoice.length ? 'The story needs its voice-over (Step 4), or "voiceover": false when the editor wants a story without one (then it needs music). ' : ''}Then apply again: the same version gets its complete video.` : ''}` } : {}) };
}

async function apply({ args, flags, cwd }) {
  const inPlace = Boolean(flags['in-place']);
  const target = path.resolve(cwd, args[0] ?? PROJECTS);
  if (!fs.existsSync(target)) throw new Error(`Not found: ${args[0] ?? PROJECTS}. Run: npm run cirg:video -- plan <footage-folder>`);
  if (flags.only === true) throw new Error('Use --only=reel, --only=story or --only=full (with an equals sign).');
  const only = typeof flags.only === 'string' ? flags.only.split(',').map((s) => s.trim()) : null;
  if (only) {
    const bad = only.filter((r) => !OUTPUTS[r]);
    if (bad.length) throw new Error(`Unknown output(s): ${bad.join(', ')}. Known: ${Object.keys(OUTPUTS).join(', ')}`);
  }
  const plans = findPlans(target);
  if (!plans.length) throw new Error(`No ${PLAN_FILE} under ${path.relative(cwd, target) || '.'}. Run: npm run cirg:video -- plan <footage-folder>`);
  const results = [];
  for (const f of plans) results.push(await applyOne(f, cwd, only, inPlace));
  console.log(JSON.stringify(results, null, 2));
  return results.every((r) => r.ok) ? 0 : 1;
}

/**
 * Reads each output's approved script with a voice tool, saves the voice-over and its word times, and writes the
 * subtitles. The story always has a script; the reel only when the editor asked for a voice-over on it.
 * `--only=reel` or `--only=story` limits it to one (the full video has no voice-over).
 */
async function voice({ args, flags, cwd }) {
  const target = path.resolve(cwd, args[0] ?? PROJECTS);
  if (!fs.existsSync(target)) throw new Error(`Not found: ${args[0] ?? PROJECTS}.`);
  const env = loadEnv(cwd);
  const tool = typeof flags.tool === 'string' ? flags.tool : env.VOICE_TOOL || DEFAULT_VOICE_TOOL;
  if (!tool) throw new Error(`Say which voice tool: --tool=${Object.keys(VOICE_TOOLS).join(' or --tool=')}, or set VOICE_TOOL= in .env.`);
  if (flags.only === true) throw new Error('Use --only=reel or --only=story (with an equals sign; the full video has no voice-over).');
  const only = typeof flags.only === 'string' ? flags.only.split(',').map((s) => s.trim()) : null;
  const unknown = (only ?? []).filter((n) => !OUTPUTS[n]);
  if (unknown.length) throw new Error(`Unknown output(s): ${unknown.join(', ')}. Known: ${Object.keys(OUTPUTS).join(', ')}`);
  const results = [];
  for (const planFile of findPlans(target)) {
    const p = JSON.parse(fs.readFileSync(planFile, 'utf8'));
    const names = Object.keys(OUTPUTS).filter((n) => (!only || only.includes(n)) && typeof p.outputs?.[n]?.script === 'string' && p.outputs[n].script.trim());
    if (!names.length) { results.push({ recipe: p.recipe, ok: false, error: `No ${only ? only.join(' or ') : 'output'} has a "script" (the approved voice-over text) in the plan.` }); continue; }
    for (const name of names) {
      const o = p.outputs[name];
      const script = o.script.trim();
      try {
        const { audio, words, model } = await speak(tool, script, env);
        const file = voiceoverName(name, tool);
        fs.writeFileSync(path.join(path.resolve(cwd, p.sourceDir), file), audio);
        const timed = alignWords(script, words);
        fs.writeFileSync(path.join(path.dirname(planFile), file.replace(/\.mp3$/, '.words.json')), JSON.stringify({ tool, model, spoken: words, words: timed }, null, 2) + '\n');
        const seconds = Math.round((words.at(-1)?.end ?? 0) * 100) / 100;
        const untimed = scriptWords(script).length - timed.length;
        const limit = OUTPUTS[name].maxSeconds - 0.5;
        o.voiceover = file;
        o.captions = [...(o.captions ?? []).filter((c) => c.style !== 'subtitle'), ...subtitleCaptions(timed)];
        fs.writeFileSync(planFile, JSON.stringify(p, null, 2) + '\n');
        results.push({ recipe: p.recipe, output: name, ok: true, tool: VOICE_TOOLS[tool].name, model, file: path.join(p.sourceDir, file), seconds, words: timed.length, ...(seconds > limit ? { tooLong: `The ${name} voice-over is ${seconds}s, over ${limit}s. Shorten the script.` } : {}), ...(untimed > 0 ? { untimed: `The last ${untimed} word(s) of the script got no time from the voice tool, so they have no subtitle. Listen to the end of the voice-over and check the script.` } : {}) });
      } catch (e) {
        results.push({ recipe: p.recipe, output: name, ok: false, error: e.message });
      }
    }
  }
  console.log(JSON.stringify(results, null, 2));
  return results.every((r) => r.ok) ? 0 : 1;
}

export default async function video(ctx) {
  const sub = ctx.args[0];
  const rest = { ...ctx, args: ctx.args.slice(1) };
  if (sub === 'plan') return plan(rest);
  if (sub === 'frames') return frames(rest);
  if (sub === 'apply') return apply(rest);
  if (sub === 'voice') return voice(rest);
  throw new Error('Usage: cirg video plan [footage-folder] | cirg video frames [plan.json|folder] | cirg video voice [plan.json|folder] --tool=elevenlabs|fish | cirg video apply [plan.json|folder] [--only=reel,story,full] [--in-place]');
}
