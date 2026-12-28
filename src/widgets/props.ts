import { clock, dayName, plus } from '../core/dates';
import { onDay } from '../core/recur';
import { first, label, occ, type State } from '../data/store';
import { T } from '../ui/theme';

/** Everything a widget shows, worked out here, because a widget can't reach the rest of the app. */
export interface Line { t: string; s: string; who: string; c: string }
export interface TodayProps { day: string; lines: Line[]; more: string; count: string }
export interface NextProps { when: string; title: string; note: string; c: string }
export interface CheckProps { n: string; t: string }

export const todayProps = (s: State, d: string): TodayProps => {
  const list = onDay(occ(s, d, d), d);
  return { day: dayName(d), lines: list.slice(0, 4).map((e) => ({ t: e.title, s: e.start ? clock(e.start) : 'All day', who: s.t.people[e.kid] ? first(s, e.kid) : '', c: s.t.people[e.kid]?.color || T.everyone })), more: list.length > 4 ? `${list.length - 4} more` : '', count: list.length ? `${list.length} today` : 'Nothing planned' };
};
/** The next thing after a given time, looking into tomorrow if today is done. */
export const nextProps = (s: State, d: string, time: string): NextProps => {
  for (const day of [d, plus(d, 1)]) {
    const e = onDay(occ(s, day, day), day).find((x) => x.start && (day !== d || x.start > time));
    if (e) { const kid = s.t.people[e.kid]; return { when: `${day === d ? 'Next' : 'Tomorrow'}, ${clock(e.start)}`, title: e.title, note: kid && kid.kind !== 'adult' ? (e.who ? `${kid.name}, ${label(s, e.who)}` : kid.kind === 'pet' ? `${kid.name}, nobody taking yet` : `${kid.name} needs a driver`) : kid?.name || 'Everyone', c: kid?.color || T.everyone }; }
  }
  return { when: 'Next', title: 'Nothing planned', note: '', c: T.everyone };
};
export const checkProps = (s: State): CheckProps => ({ n: String(s.inbox.length), t: s.inbox.length === 1 ? 'Event to check' : s.inbox.length ? 'Events to check' : 'All caught up' });
