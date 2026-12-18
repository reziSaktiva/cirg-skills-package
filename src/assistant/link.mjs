// True when the post text holds the article's link (the same address, not a longer one such as <slug>-2).
export const hasLink = (text, url) => new RegExp(`${String(url).replace(/\/+$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9-])`, 'i').test(String(text ?? ''));
