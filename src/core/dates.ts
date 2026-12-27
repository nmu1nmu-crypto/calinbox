export const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const p2 = (n: number) => String(n).padStart(2, '0');

/** Dates are plain YYYY-MM-DD strings. UTC is only used for arithmetic, so daylight saving can't move a day. */
export const D = (s: string) => new Date(s + 'T00:00:00Z');
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const ymd = (y: number, m: number, d: number) => `${y}-${p2(m)}-${p2(d)}`;
export const valid = (y: number, m: number, d: number) => {
  const x = new Date(Date.UTC(y, m - 1, d));
  return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d;
};
export const plus = (s: string, n: number) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
export const diff = (a: string, b: string) => Math.round((D(b).getTime() - D(a).getTime()) / 864e5);
export const dow = (s: string) => D(s).getUTCDay();
export const monday = (s: string) => plus(s, -((dow(s) + 6) % 7));
export const localToday = (now = new Date()) => ymd(now.getFullYear(), now.getMonth() + 1, now.getDate());
export const localTime = (now = new Date()) => p2(now.getHours()) + ':' + p2(now.getMinutes());

export const mins = (t: string) => { const [h, m] = (t || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export const hhmm = (n: number) => { const x = ((n % 1440) + 1440) % 1440; return p2(Math.floor(x / 60)) + ':' + p2(x % 60); };
export const clock = (t: string) => {
  const n = mins(t), h = Math.floor(n / 60) % 24, m = n % 60;
  return (h % 12 || 12) + (m ? ':' + p2(m) : '') + (h < 12 ? 'am' : 'pm');
};
export const dayName = (s: string) => DOW[dow(s)];
export const dayShort = (s: string) => {
  if (!s) return 'No date yet';
  const d = D(s);
  return `${DOW[d.getUTCDay()].slice(0, 3)} ${d.getUTCDate()} ${MON[d.getUTCMonth()].slice(0, 3)}`;
};
export const dayLong = (s: string) => { const d = D(s); return `${DOW[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
export const monthName = (s: string) => { const d = D(s); return `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

export const when = (e: { date: string; endDate?: string; start: string; end: string }) => {
  if (!e.date) return 'No date yet';
  const span = e.endDate && e.endDate > e.date ? ' to ' + dayShort(e.endDate) : '';
  return dayShort(e.date) + span + (e.start ? ', ' + clock(e.start) + (e.end ? ' to ' + clock(e.end) : '') : ', all day');
};
