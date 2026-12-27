import type { CalEvent, Occ } from './types';
import { D, diff, iso, plus } from './dates';

const addMonths = (s: string, n: number) => {
  const d = D(s), day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return iso(d);
};

/** Days when school is closed, from events marked `closed`. */
export const closedDays = (events: CalEvent[]) => {
  const out = new Set<string>();
  for (const e of events) {
    if (!e.closed || e.deleted) continue;
    for (let d = e.date, n = 0; d <= (e.endDate || e.date) && n < 120; d = plus(d, 1), n++) out.add(d);
  }
  return out;
};

const starts = (e: CalEvent, from: string, to: string, closed: Set<string>): string[] => {
  const len = e.endDate ? Math.max(0, diff(e.date, e.endDate)) : 0;
  const lo = plus(from, -len), hi = e.until && e.until < to ? e.until : to;
  if (e.repeat === 'none') return e.date >= lo && e.date <= to ? [e.date] : [];
  const out: string[] = [];
  if (e.repeat === 'quarter') {
    for (let k = 0; k < 400; k++) { const d = addMonths(e.date, k * 3); if (d > hi) break; if (d >= lo) out.push(d); }
    return out;
  }
  const step = e.repeat === 'fortnight' ? 14 : 7;
  const skip = Math.max(0, Math.ceil(diff(e.date, lo) / step));
  for (let d = plus(e.date, skip * step); d <= hi; d = plus(d, step)) if (e.repeat !== 'term' || !closed.has(d)) out.push(d);
  return out;
};

const byTime = (a: Occ, b: Occ) => a.date.localeCompare(b.date) || (a.start || '').localeCompare(b.start || '') || a.title.localeCompare(b.title);

/** Every appearance of every event between two days, with single-day changes applied. */
export const expand = (events: CalEvent[], from: string, to: string): Occ[] => {
  const closed = closedDays(events), out: Occ[] = [];
  for (const e of events) {
    if (e.deleted) continue;
    // A moved date can come from outside the window, so moved ones are looked at separately.
    const days = new Set(starts(e, from, to, closed));
    for (const [d, o] of Object.entries(e.overrides || {})) if (o.date && starts(e, d, d, closed).length) days.add(d);
    for (const day of days) {
      const o = e.overrides?.[day];
      if (o?.skip) continue;
      const len = e.endDate ? diff(e.date, e.endDate) : 0;
      const date = o?.date || day;
      const last = len ? plus(date, len) : date;
      if (last < from || date > to) continue;
      const { done, skip: _s, ...change } = o || {};
      out.push({
        ...e, ...change, date, day, key: e.id + '@' + day,
        endDate: len ? last : undefined,
        needs: e.repeat === 'none' && !done ? e.needs : e.needs.map((n) => ({ t: n.t, on: (done || []).includes(n.t) })),
      });
    }
  }
  return out.sort(byTime);
};
export const onDay = (occ: Occ[], day: string) => occ.filter((e) => e.date <= day && (e.endDate || e.date) >= day);
