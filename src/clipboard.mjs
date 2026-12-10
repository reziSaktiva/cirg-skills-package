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

function tryEach(list, input) {
  for (const [cmd, args] of list) {
    const r = spawnSync(cmd, args, { input, encoding: 'utf8', windowsHide: true, timeout: 10000 });
    if (!r.error && r.status === 0) return { text: r.stdout ?? '' };
  }
  return null;
}

export function readClipboard(platform = process.platform) {
  const tools = TOOLS[platform] ?? TOOLS.linux;
  const r = tryEach(tools.read);
  if (r) return r;
  return { error: platform === 'linux' ? 'Could not read the clipboard. Install wl-clipboard or xclip, then try again.' : 'Could not read the clipboard.' };
}

export function clearClipboard(platform = process.platform) {
  const tools = TOOLS[platform] ?? TOOLS.linux;
  return !!tryEach(tools.clear, '');
}
