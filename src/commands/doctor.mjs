import fs from 'node:fs';
import path from 'node:path';
import { check } from './check.mjs';
import { skillsInstalled } from './init.mjs';
import { hasAgentsFile } from '../agent-files.mjs';
import { loadEnv } from '../env.mjs';
import { SERVICES, SKILL_SERVICES } from '../services.mjs';
import { FFMPEG, missingFilters, BREW_FFMPEG_INSTALL } from '../video/ffmpeg.mjs';
import { readChosen, readAgents } from '../chosen.mjs';
import { bufferMcpAgents, BUFFER_MCP_AGENTS, agentKey, USE_TIER_ONE_AGENT } from './mcp.mjs';
import { latestRelease, ownVersion, compareVersions } from '../release.mjs';

// Skills that cut video with ffmpeg: they need it and its steadying filters (ADR 0028, 0029).
const VIDEO_SKILLS = ['cirg-create-short-videos', 'cirg-create-full-videos'];

const SKILL_LABELS = {
  'cirg-keyword-research': 'Keyword research',
  'cirg-create-recipe-draft': 'Recipe draft',
  'cirg-create-roundup-draft': 'Roundup draft',
  'cirg-image-edit': 'Image edit',
  'cirg-create-short-videos': 'Short videos',
  'cirg-create-full-videos': 'Full videos',
  'cirg-schedule-posts': 'Posts',
};

const POSTS_SKILL = 'cirg-schedule-posts';

// The assistant (ADR 0032) is read-only and always installed, so it is never NOT READY. It lists the sources it can use today;
// a missing one only limits what it can answer. Names only, never values.
export function assistantSources(cwd, env) {
  const agents = readAgents(cwd);
  const tierOne = bufferMcpAgents(cwd, agents).length > 0;
  const noTierOne = !!agents && !agents.some((a) => BUFFER_MCP_AGENTS[agentKey(a)]);
  return [
    { id: 'wordpress', ok: !!(env.WP_USER && env.WP_APP_PASSWORD), what: 'WordPress login', fix: 'Say "connect wp" to save your WordPress login: article SEO scores need it (finding an article does not).' },
    { id: 'buffer', ok: tierOne, what: 'Buffer', fix: noTierOne ? USE_TIER_ONE_AGENT : 'Say "connect buffer" to add it to your agent: post performance needs it (Claude Code, Codex or Cursor only).' },
  ];
}

// Names only, never values. Each problem carries the one thing to do about it.
export async function doctor({ cwd, offline = false, env = loadEnv(cwd), nodeVersion = process.versions.node, latest, version = ownVersion(), ffmpeg = FFMPEG, filters = missingFilters, platform = process.platform } = {}) {
  // Only the skills the editor chose must be ready (ADR 0025). Nothing chosen yet: all of them.
  const picked = readChosen(cwd);
  const base = [];
  const major = Number(nodeVersion.split('.')[0]);
  base.push({ id: 'node', ok: major >= 20, what: `Node ${nodeVersion}`, fix: 'Install Node 20 or newer from nodejs.org, then reopen the terminal.' });
  base.push({ id: 'skills', ok: skillsInstalled(cwd), what: 'Skills installed in an agent folder', fix: 'Run the install command from the README again in this folder.' });
  base.push({ id: 'agents-file', ok: hasAgentsFile(cwd), what: 'AGENTS.md (agent instructions)', fix: 'Run the install command from the README again in this folder.' });
  base.push({ id: 'gitignore', ok: fs.existsSync(path.join(cwd, '.gitignore')) && /^\/?\.env\s*$/m.test(fs.readFileSync(path.join(cwd, '.gitignore'), 'utf8')), what: '.env is ignored by git', fix: 'Run the install command from the README again in this folder.' });
  base.push({ id: 'ffmpeg', ok: !!ffmpeg && fs.existsSync(ffmpeg), what: 'Video tool (ffmpeg)', fix: 'Reinstall the package without blocking its downloads, or ask the team lead.', only: VIDEO_SKILLS });
  // Steadying and subtitles need ffmpeg filters the bundled Mac build lacks, so Macs use Homebrew's ffmpeg-full (ADR 0028).
  // Only checked when the videos job is chosen (it runs ffmpeg once).
  const lacking = base.at(-1).ok && (!picked || picked.some((s) => VIDEO_SKILLS.includes(s))) ? filters(ffmpeg) : null;
  if (lacking?.length) {
    const cannot = [lacking.some((f) => f.startsWith('vidstab')) && 'steady shaky shots', lacking.includes('subtitles') && 'add subtitles'].filter(Boolean).join(' or ');
    base.push({
      id: 'ffmpeg-filters', ok: false, full: true, only: VIDEO_SKILLS,
      what: `The video tool cannot ${cannot} (its ffmpeg has no ${lacking.join(', ')})`,
      fix: platform === 'darwin'
        ? `Install Homebrew's ffmpeg-full: your agent runs ${BREW_FFMPEG_INSTALL} (it asks first; a few minutes), then runs the doctor again. No Homebrew? Get it from brew.sh, or ask the team lead.`
        : 'Reinstall the package without blocking its downloads, or ask the team lead.',
    });
  }

  const project = base.filter((b) => !b.ok && !b.only).map((b) => ({ what: `${b.what} is missing`, fix: b.fix }));
  const skills = [];
  for (const skill of Object.keys(SKILL_SERVICES)) {
    if (picked && !picked.includes(skill)) {
      skills.push({ skill, label: SKILL_LABELS[skill], chosen: false, ready: false, issues: [], optional: [] });
      continue;
    }
    const r = await check(skill, { cwd, offline, env });
    const issues = [];
    for (const b of base) if (!b.ok && b.only?.includes(skill)) issues.push({ what: b.full ? b.what : `${b.what} is missing`, fix: b.fix });
    for (const m of r.missing) issues.push({ what: `${SERVICES[m.service].label}: not connected (${m.vars.join(', ')})`, fix: m.fix });
    for (const i of r.invalid) issues.push({ what: `${SERVICES[i.service].label}: ${i.reason}`, fix: i.fix });
    // Posts needs Buffer's server only when the editor chose it: an install made before the posts job has none, and keeps working.
    const buffer = skill === POSTS_SKILL && !picked;
    for (const i of buffer ? [] : r.mcp?.issues ?? []) issues.push(i);
    if (r.fonts?.missing.length) issues.push({ what: `Brand fonts missing (${r.fonts.missing.join(', ')})`, fix: 'Run the install command from the README again; if it still fails, tell the team lead.' });
    if (r.references && r.references.status !== 'fresh') issues.push({ what: `Reference articles are ${r.references.status}`, fix: r.references.fix });
    const optional = (r.optional ?? []).filter((o) => o.status !== 'ready').map((o) => ({ what: `${SERVICES[o.service].label}: ${o.status === 'missing' ? `not connected (${o.vars.join(', ')})` : o.reason}`, fix: o.fix }));
    optional.push(...(r.mcp?.advice ?? []));
    skills.push({ skill, label: SKILL_LABELS[skill], chosen: true, ready: !issues.length && !project.length, issues, optional });
  }
  const assistant = { label: 'Assistant', ready: true, sources: assistantSources(cwd, env) };
  const used = skills.filter((s) => s.chosen);
  // A newer release is advice, never a failure. Offline or GitHub unreachable: say nothing.
  const rel = latest !== undefined ? latest : offline ? null : await latestRelease();
  const update = rel && compareVersions(rel.version, version) > 0 ? { version: rel.version, current: version, fix: 'Say "update cirg" and your agent runs npm run cirg:update (keeps your keys and work).' } : null;
  return { ready: !project.length && used.every((s) => s.ready), chosen: picked, update, project, skills, assistant, base: base.map(({ id, ok, what }) => ({ id, ok, what })), offline };
}

export function format(report) {
  const lines = [];
  const all = !report.chosen;
  lines.push(report.ready
    ? (all ? 'READY: every skill can be used.' : 'READY: every skill you chose can be used.')
    : (all ? 'NOT READY: some skills need one more step.' : 'NOT READY: a skill you chose needs one more step.'));
  lines.push('');
  for (const i of report.project) lines.push(`✗ Project: ${i.what}\n    Fix: ${i.fix}`);
  if (report.project.length) lines.push('');
  for (const s of report.skills) {
    if (s.chosen === false) { lines.push(`- not set up  ${s.label} (not chosen; say "I also do ${s.label.toLowerCase()}" to add it)`); continue; }
    lines.push(`${s.ready ? '✓ READY    ' : '✗ NOT READY'}  ${s.label}`);
    for (const i of s.issues) lines.push(`    - ${i.what}\n      Fix: ${i.fix}`);
    for (const i of s.optional ?? []) lines.push(`    - (optional) ${i.what}\n      Fix: ${i.fix}`);
  }
  if (report.assistant) {
    lines.push(`✓ READY      ${report.assistant.label} (read-only; always installed)`);
    for (const src of report.assistant.sources) lines.push(src.ok ? `    - ${src.what}: ${src.id === 'wordpress' ? 'saved' : 'added'}` : `    - ${src.what}: ${src.id === 'wordpress' ? 'not saved' : 'not added'} (limits some answers)\n      Fix: ${src.fix}`);
  }
  if (report.update) lines.push(`\nUpdate available: v${report.update.version} (you have v${report.update.current}).\n    ${report.update.fix}`);
  if (report.offline) lines.push('\n(Offline check: accounts were not tested live.)');
  return lines.join('\n');
}

export default async function doctorCommand({ flags, cwd }) {
  const report = await doctor({ cwd, offline: !!flags.offline });
  console.log(flags.json ? JSON.stringify(report, null, 2) : format(report));
  // Fails when a chosen skill is not ready, so a script or agent can stop on it (ADR 0025). --strict is kept for old scripts.
  return report.ready ? 0 : 1;
}
