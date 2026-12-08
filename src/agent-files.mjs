import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TEMPLATE = fileURLToPath(new URL('../templates/AGENTS.md', import.meta.url));
const BEGIN = '<!-- cirg:begin -->';
const END = '<!-- cirg:end -->';

const POINTER = 'Follow the instructions in `AGENTS.md` in this folder (the Cook It Real Good setup, secrets and skills rules).';

// AGENTS.md is the one real file. Platforms that do not read it get a short pointer file.
// `body` is what goes inside the managed block; `front` is optional file-level front matter for a new file.
export const AGENT_FILES = {
  claude: { file: 'CLAUDE.md', body: '@AGENTS.md' },
  gemini: { file: 'GEMINI.md', body: '@AGENTS.md' },
  copilot: { file: '.github/copilot-instructions.md', body: POINTER },
  cursor: { file: '.cursor/rules/cirg.mdc', body: POINTER, front: '---\ndescription: Cook It Real Good setup, secrets and skills rules\nalwaysApply: true\n---\n' },
  windsurf: { file: '.windsurf/rules/cirg.md', body: POINTER, front: '---\ntrigger: always_on\n---\n' },
};

const block = (body) => `${BEGIN}\n${body.trim()}\n${END}\n`;

// Write or refresh our block. Anything the user already has in the file stays; only our block is replaced.
export function writeManaged(file, body, front = '') {
  const next = block(body);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, front + next);
    return 'created';
  }
  const text = fs.readFileSync(file, 'utf8');
  const i = text.indexOf(BEGIN);
  const j = text.indexOf(END);
  if (i !== -1 && j > i) {
    const updated = text.slice(0, i) + next + text.slice(j + END.length).replace(/^\r?\n/, '');
    if (updated !== text) fs.writeFileSync(file, updated);
    return updated === text ? 'unchanged' : 'updated';
  }
  // No complete block: drop a stray begin marker (its end was deleted), keep everything else, and append a fresh block.
  const kept = text.split(BEGIN).join('').replace(/\s*$/, '\n\n');
  fs.writeFileSync(file, (front && !kept.startsWith('---') ? front : '') + kept + next);
  return 'appended';
}

export function installAgentFiles(cwd, agents) {
  const done = [];
  const template = fs.readFileSync(TEMPLATE, 'utf8');
  if (path.resolve(cwd) === path.resolve(fileURLToPath(new URL('..', import.meta.url)))) return done;
  done.push(['AGENTS.md', writeManaged(path.join(cwd, 'AGENTS.md'), template)]);
  for (const a of agents) {
    const spec = AGENT_FILES[a];
    if (spec) done.push([spec.file, writeManaged(path.join(cwd, spec.file), spec.body, spec.front)]);
  }
  return done;
}

export const hasAgentsFile = (cwd) => fs.existsSync(path.join(cwd, 'AGENTS.md')) && fs.readFileSync(path.join(cwd, 'AGENTS.md'), 'utf8').includes(BEGIN);
