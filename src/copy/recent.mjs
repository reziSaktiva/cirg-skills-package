// The posts and drafts a new article must not echo: the downloaded posts and the editor's own last five drafts.
import fs from 'node:fs';
import path from 'node:path';

const OWN_DRAFTS = 5;
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };

function posts(cwd) {
  const dir = path.join(cwd, 'reference', 'articles');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => {
    const md = read(path.join(dir, f)) ?? '';
    const text = md.split('\n').slice(1).filter((l) => !/^(URL|Published|Description): /.test(l) && !/^- \[[^\]]*\]\([^)]*\)\s*$/.test(l))
      .map((l) => l.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')).join('\n');
    return { name: `the post "${md.match(/^# (.*)$/m)?.[1] ?? f}"`, text, description: md.match(/^Description: (.*)$/m)?.[1] };
  });
}

function drafts(cwd, except) {
  const root = path.join(cwd, 'projects');
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root).flatMap((d) => ['draft.json', 'roundup.json'].map((f) => path.join(root, d, 'draft', f)))
    .filter((f) => fs.existsSync(f) && path.resolve(f) !== path.resolve(except))
    .map((f) => ({ f, at: fs.statSync(f).mtimeMs })).sort((a, b) => b.at - a.at).slice(0, OWN_DRAFTS)
    .flatMap(({ f }) => {
      try {
        const d = JSON.parse(read(f));
        return [{ name: `your draft "${d.title}"`, text: String(d.content ?? ''), description: d.seo?.meta_description }];
      } catch { return []; } // a half-written draft is no reason to stop
    });
}

export const recentTexts = (cwd, file) => [...posts(cwd), ...drafts(cwd, path.resolve(cwd, file))];
