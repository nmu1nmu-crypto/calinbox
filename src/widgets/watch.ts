import { clock, dayName, plus } from '../core/dates';
import { liftsToSort } from '../core/clash';
import { onDay } from '../core/recur';
import { askLine, asksForMe, first, isKid, label, occ, packFor, people, type State } from '../data/store';
import { T } from '../ui/theme';

/** The next three days, worded for the watch. The names match `Plan.swift`. */
export const watchPlan = (s: State, today: string, hour: number) => {
  const all = occ(s, today, plus(today, 2)), open = new Set(liftsToSort(all, people(s)).map((e) => e.key)), color = (id: string) => s.t.people[id]?.color || T.everyone, pack = packFor(s, today, hour);
  const when = (d: string, start: string) => [d === today ? 'Today' : d === plus(today, 1) ? 'Tomorrow' : dayName(d), start && clock(start)].filter(Boolean).join(', ');
  return {
    asks: asksForMe(s, today).slice(0, 5).map(({ a, o }) => ({ id: a.id, title: askLine(s, a, o), note: o.title, when: when(o.date, a.leg === 'who' ? o.start : o.end || o.start), from: first(s, a.from), color: color(o.kid) })),
    items: [0, 1, 2].flatMap((k) => onDay(all, plus(today, k)).map((e) => {
      const d = plus(today, k), taken = ['child', 'pet'].includes(s.t.people[e.kid]?.kind);
      return { id: e.id, day: e.day, date: d, title: e.title, place: e.place, at: e.start ? new Date(`${d}T${e.start}:00`).getTime() / 1000 : 0, time: e.start ? clock(e.start) : 'All day', kid: first(s, e.kid), driver: taken && e.who ? (e.who === s.me ? 'You' : label(s, e.who)) : '', open: open.has(e.key) && !isKid(s), color: color(e.kid) };
    })).slice(0, 40),
    packTitle: pack.title,
    pack: pack.items.slice(0, 20).map(({ o, n }) => ({ event: o.id, day: o.day, title: n.t, on: n.on, color: color(o.kid) })),
  };
};
