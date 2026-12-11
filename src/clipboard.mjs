import { spawnSync } from 'node:child_process';

// Read and clear the system clipboard with the tools each OS already has. Nothing is installed and nothing is logged.
// Linux needs wl-clipboard (Wayland) or xclip or xsel; without one, read() returns { error }.
const UTF8 = '[Console]::OutputEncoding=[Text.Encoding]::UTF8;';
const TOOLS = {
  darwin: { read: [['pbpaste', []]], clear: [['pbcopy', []]] },
  win32: {
    read: [['powershell', ['-NoProfile', '-NonInteractive', '-Command', `${UTF8} Get-Clipboard -Raw`]]],
    clear: [['powershell', ['-NoProfile', '-NonInteractive', '-Command', 'Set-Clipboard -Value ""']]],
  },
  linux: {
    read: [['wl-paste', ['--no-newline']], ['xclip', ['-selection', 'clipboard', '-o']], ['xsel', ['--clipboard', '--output']]],
    clear: [['wl-copy', ['--clear']], ['xsel', ['--clipboard', '--clear']], ['xclip', ['-selection', 'clipboard', '-i']]],
  },
};

// Returns { text } when a tool succeeds, { ran: true } when a tool exists but failed (an empty or locked clipboard), null when no tool exists.
function tryEach(list, input, run = spawnSync) {
  let ran = false;
  for (const [cmd, args] of list) {
    const r = run(cmd, args, { input, encoding: 'utf8', windowsHide: true, timeout: 10000 });
    if (r.error) continue;
    if (r.status === 0) return { text: r.stdout ?? '' };
    ran = true;
  }
  return ran ? { ran: true } : null;
}

export function readClipboard(platform = process.platform, run) {
  const tools = TOOLS[platform] ?? TOOLS.linux;
  const r = tryEach(tools.read, undefined, run);
  if (r?.text !== undefined) return r;
  // A tool that ran but failed means an empty or briefly locked clipboard: report no text so the watcher keeps waiting.
  if (r) return { text: '' };
  return { error: platform === 'linux' ? 'Could not read the clipboard. Install wl-clipboard or xclip, then try again.' : 'Could not read the clipboard.' };
}

// True only when the clipboard reads back empty afterwards.
export function clearClipboard(platform = process.platform, run) {
  const tools = TOOLS[platform] ?? TOOLS.linux;
  if (tryEach(tools.clear, '', run)?.text === undefined) return false;
  return !readClipboard(platform, run).text?.trim();
}
