import type { Occ, Person, Who } from './types';
import { clock, mins } from './dates';
import { forIds, going, isFor, list as names } from './who';

/** Day scale: one point a minute, with three or more empty hours folded into one short band. */
export const dayAxis = (list: Pick<Occ, 'start' | 'end'>[]) => {
  const ev = list.filter((e) => e.start).map((e) => [mins(e.start), Math.max(mins(e.end), mins(e.start) + 15)]).sort((p, q) => p[0] - q[0]);
  const from = Math.min(8, ...ev.map((e) => Math.floor(e[0] / 60)));
  const to = Math.min(24, Math.max(20, ...ev.map((e) => Math.ceil(e[1] / 60))));
  const quiet = (h: number) => !ev.some((e) => e[0] < h * 60 + 60 && e[1] > h * 60);
  const lines: { t: string; top: number }[] = [], gaps: { t: string; top: number }[] = [], at: Record<number, number> = {};
  let y = 0, h = from;
  const line = (n: number) => { at[n] = y; lines.push({ t: (n % 12 || 12) + (n % 24 < 12 ? 'am' : 'pm'), top: y }); };
  while (h < to) {
    let n = h; while (n < to && quiet(n)) n++;
    line(h);
    if (n - h >= 3) {
      const next = ev.find((e) => e[0] >= n * 60);
      gaps.push({ top: y + 8, t: next ? 'Nothing until ' + clock(Math.floor(next[0] / 60) + ':' + (next[0] % 60)) : ev.length ? 'Nothing else planned' : 'Nothing planned' });
      y += 60; h = n;
    } else { y += 60; h++; }
  }
  line(to);
  const last = to;
  return {
    lines, gaps, height: y + 20,
    y: (m: number) => { let k = Math.min(last, Math.max(from, Math.floor(m / 60))); while (at[k] === undefined && k > from) k--; return at[k] + (k === last ? 0 : Math.min(m - k * 60, 60)); },
  };
};

export interface Lane { key: string; col: number; span: number; top: number; h: number; t: string; sub: string; color: Who; occ: Occ; slot: number; slots: number }
export interface Ask { key: string; col: number; top: number; h: number; person: Person; occ: Occ; leg: 'who' | 'back' }

const MIN = 44;
/** Who gets a column. A pet only has one on days it has a plan, and in a big family whoever is busy comes first. */
export const columns = (list: Occ[], people: Person[], max = Infinity) => {
  const busy = (p: Person) => list.some((e) => isFor(e, p.id) || e.who === p.id || e.back === p.id), show = people.filter((p) => p.kind !== 'pet' || busy(p));
  return show.length <= max ? show : [...show].sort((a, b) => Number(busy(b)) - Number(busy(a))).slice(0, max).sort((a, b) => a.order - b.order);
};

/** The family day in columns: whose plan it is and who is driving, side by side on one time scale. */
export const lanes = (list: Occ[], people: Person[]) => {
  const ax = dayAxis(list), col = new Map(people.map((p, k) => [p.id, k])), n = people.length;
  const name = (id: Who) => (id === 'car' ? 'Carpool' : people.find((p) => p.id === id)?.label || people.find((p) => p.id === id)?.name || '');
  const blocks: Lane[] = [], asks: Ask[] = [];
  const put = (key: string, c: number, span: number, a: number, b: number, t: string, sub: string, color: Who, occ: Occ) =>
    blocks.push({ key, col: c, span, top: ax.y(a), h: Math.max(MIN, ax.y(b) - ax.y(a)), t, sub, color, occ, slot: 0, slots: 1 });
  for (const e of list) {
    if (!e.start) continue;
    const a = mins(e.start), b = Math.max(mins(e.end), a + 15);
    const mine = forIds(e).filter((x) => col.has(x)), { taken, alone } = going(e, people);
    if (!mine.length) { put(e.key, 0, n, a, b, e.title, clock(e.start) + (e.who ? ', ' + name(e.who) : ''), 'all', e); continue; }
    // A plan for two people shows in both their columns.
    mine.forEach((x, k) => put(e.key + (k ? '+' + x : ''), col.get(x)!, 1, a, b, e.title, clock(e.start), x, e));
    if (!taken.length) continue;
    const them = names(taken.map((p) => p.name));
    if (e.who && col.has(e.who) && !mine.includes(e.who)) put(e.key + 'w', col.get(e.who)!, 1, a, b, 'Takes ' + them, clock(e.start), e.who, e);
    if (e.back && e.back !== e.who && col.has(e.back) && !mine.includes(e.back)) put(e.key + 'b', col.get(e.back)!, 1, b, Math.min(b + MIN, 1439), 'Gets ' + them, clock(e.end || e.start), e.back, e);
    if (!e.who && alone) for (const p of people) if (p.kind === 'adult') asks.push({ key: e.key + p.id, col: col.get(p.id)!, top: ax.y(a), h: Math.max(MIN, ax.y(b) - ax.y(a)), person: p, occ: e, leg: 'who' });
  }
  // Anything that would sit on top of something else in its column shares the width instead.
  const hit = (x: Lane, y: Lane) => x.top < y.top + y.h && y.top < x.top + x.h && x.col < y.col + y.span && y.col < x.col + x.span;
  const done: Lane[] = [];
  for (const b of [...blocks].sort((x, y) => x.top - y.top || y.span - x.span)) {
    const taken = new Set(done.filter((x) => hit(x, b)).map((x) => x.slot)); let k = 0; while (taken.has(k)) k++;
    b.slot = k; done.push(b);
  }
  for (const b of blocks) b.slots = Math.max(b.slot, ...blocks.filter((x) => hit(x, b)).map((x) => x.slot)) + 1;
  return { ...ax, blocks, asks: asks.filter((q) => !blocks.some((b) => q.col >= b.col && q.col < b.col + b.span && b.occ.key !== q.occ.key && b.top < q.top + q.h - 4 && q.top < b.top + b.h - 4)) };
};
