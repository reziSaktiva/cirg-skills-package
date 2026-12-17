// Times for scheduling, with Intl only (no date library). The account's time zone is an IANA name from the found file
// (account.timezone). Buffer takes a due time as ISO 8601 with an offset.

/** The zone's own name for the editor: throws a plain sentence when it is not an IANA time zone. */
export function checkZone(zone) {
  if (typeof zone !== 'string' || !zone.trim()) throw new Error('The found file has no time zone for the Buffer account. Read the account with get_account and save it as "account" with its "timezone" (like America/New_York).');
  try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); } catch { throw new Error(`"${zone}" is not a time zone I know (the found file's account.timezone should look like America/New_York). Read the account again with get_account.`); }
  return zone;
}

const parts = (ms, zone) => {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', weekday: 'long', year: 'numeric', month: 'long', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const month = new Intl.DateTimeFormat('en-US', { timeZone: zone, month: '2-digit' }).format(new Date(ms));
  return { weekday: p.weekday, monthName: p.month, y: +p.year, mo: +month, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second };
};

/** Minutes the zone is ahead of UTC at that instant. */
function offsetMinutes(ms, zone) {
  const p = parts(ms, zone);
  return Math.round((Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000) / 60000);
}

const pad = (n) => String(n).padStart(2, '0');
const sign = (min) => `${min < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(min) / 60))}:${pad(Math.abs(min) % 60)}`;

/** The instant as ISO 8601 written in the zone, e.g. 2026-12-20T17:00:00-05:00. */
export function inZone(date, zone) {
  const ms = date.getTime();
  const p = parts(ms, zone);
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}${sign(offsetMinutes(ms, zone))}`;
}

/** The instant for the editor: "Sunday 20 December 2026, 17:00 (America/New_York, UTC-05:00)". */
export function describeTime(date, zone) {
  const p = parts(date.getTime(), zone);
  return `${p.weekday} ${p.d} ${p.monthName} ${p.y}, ${pad(p.h)}:${pad(p.mi)} (${zone}, UTC${sign(offsetMinutes(date.getTime(), zone))})`;
}

const EXAMPLE = 'a date and time like 2026-12-20 17:00 (the Buffer account\'s time zone), or with an offset like 2026-12-20T17:00:00-05:00 or ...Z';
const WALL = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/;
const ABSOLUTE = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/i;

/**
 * The editor's time as an instant. Without an offset it is the wall-clock time in `zone`; with Z or an offset it is exact.
 * Throws a plain sentence for a time it cannot read, a date that is not real, or a time the clocks skip over.
 */
export function parseWhen(text, zone) {
  const raw = String(text).trim();
  const abs = ABSOLUTE.exec(raw);
  const wall = abs ? null : WALL.exec(raw);
  const m = abs ?? wall;
  if (!m) throw new Error(`"${raw}" is not a time I can read. Use ${EXAMPLE}.`);
  const [y, mo, d, h, mi, s] = [m[1], m[2], m[3], m[4], m[5], m[6] ?? '0'].map(Number);
  const real = new Date(Date.UTC(y, mo - 1, d, h, mi, s));
  if (real.getUTCFullYear() !== y || real.getUTCMonth() !== mo - 1 || real.getUTCDate() !== d || h > 23 || mi > 59 || s > 59) throw new Error(`"${raw}" is not a real date and time. Use ${EXAMPLE}.`);
  if (abs) {
    const off = abs[7].toUpperCase() === 'Z' ? 0 : (abs[7][0] === '-' ? -1 : 1) * (Number(abs[7].slice(1, 3)) * 60 + Number(abs[7].slice(4)));
    return new Date(real.getTime() - off * 60000);
  }
  // Wall time in the zone: find the instant whose zoned wall time is this one.
  let ms = real.getTime();
  for (let i = 0; i < 3; i++) ms = real.getTime() - offsetMinutes(ms, zone) * 60000;
  const back = parts(ms, zone);
  if (back.y !== y || back.mo !== mo || back.d !== d || back.h !== h || back.mi !== mi) throw new Error(`${raw} does not exist in ${zone}: the clocks skip that hour. Choose another time.`);
  return new Date(ms);
}
