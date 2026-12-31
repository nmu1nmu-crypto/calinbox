import type { Occ, Person, Who } from './types';
import { clock, mins } from './dates';
import { forIds, going, noDriver, overlap, type For } from './who';

/** A stretch when someone is busy, from a work calendar. Titles are never read. */
export interface Busy { personId: Who; date: string; start: string; end: string }
interface Plan { id?: string; date: string; start: string; end: string; who: Who; kid: Who; also?: string[]; title: string; allDay?: boolean }

export const TRAVEL = 15;
const same = (a: string, b: string) => { const f = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ''); const x = f(a), y = f(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); };
/** People whose time an event takes up. */
const uses = (e: For & { who: Who }) => [...new Set([e.who, ...forIds(e)])].filter((x) => x && x !== 'all' && x !== 'car');

export const warnFor = (i: Plan, occ: Occ[], busy: Busy[], people: Person[], extra: { fromMail?: boolean } = {}): string => {
  if (!i.date) return 'Add a date before you approve.';
  if (!i.allDay) {
    if (!i.start) return 'Add a start time, or make it all day.';
    if (!i.end) return extra.fromMail ? 'The email didn’t say when it ends. Add an end time.' : 'Add an end time.';
    if (mins(i.end) <= mins(i.start)) return 'The end time is before the start time.';
  }
  const others = occ.filter((e) => e.date === i.date && e.id !== i.id);
  const dup = others.find((e) => same(e.title, i.title) && overlap(e, i) && Math.abs(mins(e.start) - mins(i.start)) <= 60);
  if (dup) return `You already have “${dup.title}” at ${dup.start ? clock(dup.start) : 'this date'}. This could be the same one.`;
  if (i.allDay) return '';
  const say = (id: Who) => { const p = people.find((x) => x.id === id); return p?.label || p?.name || 'Someone'; };
  const s = mins(i.start), e = mins(i.end);
  for (const id of uses(noDriver(i, people) ? { ...i, who: '' } : i)) {
    const list = [
      ...others.filter((o) => o.start && uses(o).includes(id)).map((o) => ({ a: mins(o.start), b: mins(o.end || o.start), t: `has “${o.title}”`, end: o.end || o.start, work: false })),
      ...busy.filter((o) => o.personId === id && o.date === i.date).map((o) => ({ a: mins(o.start), b: mins(o.end), t: '’s work calendar is busy', end: o.end, work: true })),
    ];
    const join = (x: { t: string; work: boolean }) => say(id) + (x.work ? '' : ' ') + x.t;
    const hit = list.find((o) => o.a < e && o.b > s);
    if (hit) return `${join(hit)} until ${clock(hit.end)}.`;
    const near = id === i.who && list.find((o) => s - o.b >= 0 && s - o.b < TRAVEL);
    if (near) return `${join(near)} until ${clock(near.end)}, so there’s no time to travel.`;
  }
  return '';
};

/** Children's and pets' events that nobody is taking them to yet. */
export const liftsToSort = (occ: Occ[], people: Person[]) => occ.filter((e) => e.start && !e.who && going(e, people).alone);
