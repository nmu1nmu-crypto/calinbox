import { clock, dayName, plus } from '../core/dates';
import { onDay } from '../core/recur';
import { forIds, going, type For } from '../core/who';
import { forName, label, occ, people, type State } from '../data/store';
import { T } from '../ui/theme';

/** Everything a widget shows, worked out here, because a widget can't reach the rest of the app. */
export interface Line { t: string; s: string; who: string; c: string }
export interface TodayProps { day: string; lines: Line[]; more: string; count: string }
export interface NextProps { when: string; title: string; note: string; c: string }
export interface CheckProps { n: string; t: string }

const color = (s: State, e: For) => (forIds(e).length > 1 ? T.everyone : s.t.people[e.kid]?.color || T.everyone);
export const todayProps = (s: State, d: string): TodayProps => {
  const list = onDay(occ(s, d, d), d);
  return { day: dayName(d), lines: list.slice(0, 4).map((e) => ({ t: e.title, s: e.start ? clock(e.start) : 'All day', who: s.t.people[e.kid] ? forName(s, e) : '', c: color(s, e) })), more: list.length > 4 ? `${list.length - 4} more` : '', count: list.length ? `${list.length} today` : 'Nothing planned' };
};
/** The next thing after a given time, looking into tomorrow if today is done. */
export const nextProps = (s: State, d: string, time: string): NextProps => {
  for (const day of [d, plus(d, 1)]) {
    const e = onDay(occ(s, day, day), day).find((x) => x.start && (day !== d || x.start > time));
    if (e) { const g = going(e, people(s)), name = forName(s, e); return { when: `${day === d ? 'Next' : 'Tomorrow'}, ${clock(e.start)}`, title: e.title, note: e.who && g.taken.length ? `${name}, ${label(s, e.who)}` : g.alone ? (g.taken.every((p) => p.kind === 'pet') ? `${name}, nobody taking yet` : `${name} ${g.taken.length > 1 ? 'need' : 'needs'} a driver`) : name || 'Everyone', c: color(s, e) }; }
  }
  return { when: 'Next', title: 'Nothing planned', note: '', c: T.everyone };
};
export const checkProps = (s: State): CheckProps => ({ n: String(s.inbox.length), t: s.inbox.length === 1 ? 'Event to check' : s.inbox.length ? 'Events to check' : 'All caught up' });
