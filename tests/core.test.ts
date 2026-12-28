import { describe, expect, it } from 'vitest';
import { expand, onDay } from '../src/core/recur';
import { dayAxis, lanes } from '../src/core/layout';
import { liftsToSort, warnFor } from '../src/core/clash';
import { plan, planMany, type Link, type Native } from '../src/core/sync';
import type { CalEvent, Occ, Person } from '../src/core/types';

const E = (id: string, date: string, start: string, end: string, more: Partial<CalEvent> = {}): CalEvent => ({ id, updatedAt: '', title: id, date, start, end, place: '', kid: 'leo', who: 'mark', back: 'mark', icon: 'star', needs: [], repeat: 'none', ...more });
const P = (id: string, name: string, label: string, kind: 'adult' | 'child', order: number): Person => ({ id, updatedAt: '', name, label, kind, color: '#fff', hair: 'short', skin: '#fff', order });
const people = [P('mark', 'Mark', 'Dad', 'adult', 0), P('sarah', 'Sarah', 'Mum', 'adult', 1), P('leo', 'Leo', '', 'child', 2), P('mia', 'Mia', '', 'child', 3)];

describe('repeats', () => {
  const days = (e: CalEvent[], a: string, b: string, id = 'x') => expand(e, a, b).filter((o) => o.id === id).map((o) => o.date);
  it('weekly', () => expect(days([E('x', '2027-01-13', '16:30', '17:30', { repeat: 'weekly' })], '2027-01-15', '2027-02-04')).toEqual(['2027-01-20', '2027-01-27', '2027-02-03']));
  it('every two weeks', () => expect(days([E('x', '2027-01-13', '', '', { repeat: 'fortnight' })], '2027-01-14', '2027-02-28')).toEqual(['2027-01-27', '2027-02-10', '2027-02-24']));
  it('every three months, from the 31st', () => expect(days([E('x', '2027-01-31', '', '', { repeat: 'quarter' })], '2027-01-01', '2027-12-31')).toEqual(['2027-01-31', '2027-04-30', '2027-07-31', '2027-10-31']));
  it('term time skips closed days', () => expect(days([E('x', '2027-02-09', '', '', { repeat: 'term' }), E('ht', '2027-02-15', '', '', { closed: true, endDate: '2027-02-19' })], '2027-02-01', '2027-03-01')).toEqual(['2027-02-09', '2027-02-23']));
  it('stops at its last day', () => expect(days([E('x', '2027-01-13', '', '', { repeat: 'weekly', until: '2027-01-20' })], '2027-01-01', '2027-03-01')).toEqual(['2027-01-13', '2027-01-20']));
  it('changes, moves and skips one day only', () => {
    const e = E('x', '2027-01-13', '16:30', '17:30', { repeat: 'weekly', needs: [{ t: 'Towel', on: false }], overrides: { '2027-01-20': { who: 'sarah', done: ['Towel'] }, '2027-01-27': { skip: true }, '2027-02-03': { date: '2027-02-05' } } });
    const o = expand([e], '2027-01-13', '2027-02-10');
    expect(o.map((x) => [x.date, x.who, x.needs[0].on])).toEqual([['2027-01-13', 'mark', false], ['2027-01-20', 'sarah', true], ['2027-02-05', 'mark', false], ['2027-02-10', 'mark', false]]);
    expect(days([e], '2027-02-05', '2027-02-05')).toEqual(['2027-02-05']);
  });
  it('several days show on each day', () => { const o = expand([E('x', '2027-02-15', '', '', { endDate: '2027-02-19' })], '2027-02-17', '2027-02-17'); expect(onDay(o, '2027-02-17')).toHaveLength(1); });
  it('clocks changing does not move a day', () => expect(days([E('x', '2027-03-21', '09:00', '10:00', { repeat: 'weekly' })], '2027-03-21', '2027-04-04')).toEqual(['2027-03-21', '2027-03-28', '2027-04-04']));
});

describe('day layout', () => {
  const occ = (...e: CalEvent[]) => expand(e, '2027-01-13', '2027-01-13');
  it('folds long gaps', () => { const a = dayAxis([{ start: '08:15', end: '09:00' }, { start: '15:45', end: '16:30' }]); expect(a.gaps[0].t).toBe('Nothing until 3:45pm'); expect(a.y(945) - a.y(900)).toBe(45); });
  it('always increases through the day', () => { const a = dayAxis([{ start: '08:15', end: '09:00' }, { start: '15:45', end: '16:30' }]); for (let m = 480; m < 1200; m += 5) expect(a.y(m + 5)).toBeGreaterThanOrEqual(a.y(m)); });
  it('asks each adult when nobody is driving', () => { const l = lanes(occ(E('swim', '2027-01-13', '16:30', '17:30', { who: '', back: 'sarah' })), people); expect(l.asks.map((a) => a.person.id)).toEqual(['mark', 'sarah']); expect(l.blocks.find((b) => b.t === 'Gets Leo')?.col).toBe(1); });
  it('puts the driver beside the child', () => { const l = lanes(occ(E('swim', '2027-01-13', '16:30', '17:30')), people); expect(l.blocks.map((b) => [b.t, b.col])).toEqual([['swim', 2], ['Takes Leo', 0]]); });
  it('overlapping things in one column share it', () => { const l = lanes(occ(E('a', '2027-01-13', '16:00', '17:00', { who: '', back: '' }), E('b', '2027-01-13', '16:30', '17:30', { who: '', back: '' })), people); expect(l.blocks.map((b) => [b.slot, b.slots])).toEqual([[0, 2], [1, 2]]); });
});

describe('clashes', () => {
  const occ = expand([E('Morning run', '2027-01-16', '09:00', '10:00', { kid: 'mark' })], '2027-01-01', '2027-02-01');
  const i = { date: '2027-01-16', start: '09:30', end: '11:00', who: 'mark', kid: 'leo', title: 'Match' };
  it('finds an overlap', () => expect(warnFor(i, occ, [], people)).toBe('Dad has “Morning run” until 10am.'));
  it('allows for travel', () => expect(warnFor({ ...i, start: '10:10' }, occ, [], people)).toMatch(/no time to travel/));
  it('is happy with a gap', () => expect(warnFor({ ...i, start: '10:15' }, occ, [], people)).toBe(''));
  it('uses work calendars without their titles', () => expect(warnFor({ ...i, date: '2027-01-14' }, [], [{ personId: 'mark', date: '2027-01-14', start: '09:00', end: '17:00' }], people)).toBe('Dad’s work calendar is busy until 5pm.'));
  it('spots a duplicate', () => expect(warnFor({ ...i, title: 'Swimming', date: '2027-01-20', start: '16:30', end: '17:30' }, expand([E('Swimming', '2027-01-20', '16:30', '17:30')], '2027-01-20', '2027-01-20'), [], people)).toMatch(/already have/));
  it('asks for what is missing', () => { expect(warnFor({ ...i, end: '' }, [], [], people)).toBe('Add an end time.'); expect(warnFor({ ...i, end: '09:00' }, [], [], people)).toMatch(/before/); });
  it('lists lifts nobody has', () => expect(liftsToSort(expand([E('a', '2027-01-13', '16:00', '17:00', { who: '' }), E('b', '2027-01-13', '16:00', '17:00', { who: '', kid: 'mark' })], '2027-01-13', '2027-01-13'), people).map((e) => e.id)).toEqual(['a']));
});

describe('calendar sync', () => {
  const [A, B] = ['2027-01-01', '2027-03-01'];
  const occ = (...e: CalEvent[]): Occ[] => expand(e, A, B);
  const f = (o: Partial<Native> = {}) => ({ title: 'swim', date: '2027-01-13', endDate: undefined, start: '16:30', end: '17:30', place: '', ...o });
  const swim = E('swim', '2027-01-13', '16:30', '17:30'), key = 'swim@2027-01-13';
  const link: Link = { key, nativeId: 'n1', base: f() };
  it('adds new things each way', () => { const p = plan(occ(swim), [{ id: 'n9', ...f({ title: 'Dentist' }) }], [], A, B); expect(p.createNative).toHaveLength(1); expect(p.createApp).toHaveLength(1); });
  it('does nothing when nothing changed', () => { const p = plan(occ(swim), [{ id: 'n1', tag: key, ...f() }], [link], A, B); expect([p.createNative, p.updateNative, p.deleteNative, p.createApp, p.updateApp, p.deleteApp].flat()).toEqual([]); expect(p.links).toEqual([link]); });
  it('carries a change from the calendar', () => expect(plan(occ(swim), [{ id: 'n1', ...f({ start: '17:00', end: '18:00' }) }], [link], A, B).updateApp).toEqual([{ key, f: { start: '17:00', end: '18:00' } }]));
  it('carries a change to the calendar', () => expect(plan(occ({ ...swim, place: 'Pool' }), [{ id: 'n1', ...f() }], [link], A, B).updateNative[0].f.place).toBe('Pool'));
  it('merges different details changed in each place', () => { const p = plan(occ({ ...swim, place: 'Pool' }), [{ id: 'n1', ...f({ title: 'Swimming' }) }], [link], A, B); expect(p.updateNative[0].f).toMatchObject({ title: 'Swimming', place: 'Pool' }); expect(p.updateApp[0].f).toEqual({ title: 'Swimming' }); expect(p.conflicts).toEqual([]); });
  it('keeps the family plan when the same detail changed twice', () => { const p = plan(occ({ ...swim, start: '16:45' }), [{ id: 'n1', ...f({ start: '16:00' }) }], [link], A, B); expect(p.conflicts).toEqual([{ key, field: 'start' }]); expect(p.updateNative[0].f.start).toBe('16:45'); });
  it('deletes each way', () => { expect(plan(occ(swim), [], [link], A, B).deleteApp).toEqual([{ key }]); expect(plan([], [{ id: 'n1', tag: key, ...f() }], [link], A, B).deleteNative).toEqual([{ key, nativeId: 'n1' }]); });
  it('does not make a second copy when both parents share one calendar', () => { const p = plan(occ(swim), [{ id: 'other-phone-id', tag: key, ...f() }], [], A, B); expect(p.createNative).toEqual([]); expect(p.createApp).toEqual([]); expect(p.links[0].nativeId).toBe('other-phone-id'); });
  it('stops if the whole calendar disappears', () => { const es = [1, 2, 3, 4].map((k) => E('e' + k, '2027-01-1' + k, '09:00', '10:00')); const ls = occ(...es).map((o) => ({ key: o.key, nativeId: 'n' + o.id, base: f({ date: o.date, title: o.title, start: '09:00', end: '10:00' }) })); const p = plan(occ(...es), [], ls, A, B); expect(p.halted).toBe(true); expect(p.deleteApp).toEqual([]); });
  it('settles: running it again changes nothing', () => {
    const o = occ({ ...swim, place: 'Pool' }), p = plan(o, [{ id: 'n1', ...f({ title: 'Swimming' }) }], [link], A, B);
    const app2 = o.map((x) => ({ ...x, ...p.updateApp[0].f })), nat2 = [{ id: 'n1', ...p.updateNative[0].f }];
    const q = plan(app2, nat2, p.links, A, B); expect([q.createNative, q.updateNative, q.updateApp, q.createApp, q.deleteApp].flat()).toEqual([]);
  });
});

describe('several calendars', () => {
  const [A, B] = ['2027-01-01', '2027-03-01'], occ = (...e: CalEvent[]): Occ[] => expand(e, A, B);
  const n = (id: string, title: string, date = '2027-01-13', o: Partial<Native> = {}): Native => ({ id, title, date, endDate: undefined, start: '16:30', end: '17:30', place: '', ...o });
  const ln = (id: string, key: string, title: string, cal: string, date = '2027-01-13'): Link => { const { id: nativeId, ...base } = n(id, title, date); return { key, nativeId, base, cal }; };
  const quiet = (p: ReturnType<typeof planMany>) => [p.createNative, p.updateNative, p.deleteNative, p.createApp, p.updateApp, p.deleteApp].flat();
  const ev = (id: string, date = '2027-01-13') => E(id, date, '16:30', '17:30');

  it('brings in events from each one and remembers where they live', () => {
    const p = planMany([], new Map([['home', [n('1', 'Dentist')]], ['work', [n('2', 'Review')]]]), [], A, B);
    expect(p.createApp.map((c) => p.calOf.get(c.nativeId))).toEqual(['home', 'work']); expect(p.createNative).toEqual([]);
  });
  it('never copies one calendar into another', () => {
    const read = new Map([['home', [n('1', 'a')]], ['work', [n('2', 'b', '2027-01-14')]]]);
    expect(quiet(planMany(occ(ev('a'), ev('b', '2027-01-14')), read, [ln('1', 'a@2027-01-13', 'a', 'home'), ln('2', 'b@2027-01-14', 'b', 'work', '2027-01-14')], A, B))).toEqual([]);
  });
  it('shows an invitation in two calendars once, from the first look and later', () => {
    const read = new Map([['home', [n('1', 'party')]], ['work', [n('2', 'party')]]]), p = planMany([], read, [], A, B);
    expect(p.createApp).toHaveLength(1);
    const q = planMany(occ(ev('party')), read, [ln('1', 'party@2027-01-13', 'party', 'home')], A, B);
    expect(quiet(q)).toEqual([]); expect(q.links.map((l) => l.cal)).toEqual(['home', 'work']);
    expect(quiet(planMany(occ(ev('party')), read, q.links, A, B))).toEqual([]);
    // Losing one copy leaves the event; losing both removes it.
    const one = planMany(occ(ev('party')), new Map([['home', []], ['work', [n('2', 'party')]]]), q.links, A, B); expect(one.deleteApp).toEqual([]); expect(one.links).toHaveLength(1);
    expect(planMany(occ(ev('party')), new Map([['home', []], ['work', []]]), one.links, A, B).deleteApp).toHaveLength(1);
  });
  it('keeps two events that really are alike in one calendar', () => expect(planMany([], new Map([['home', [n('1', 'run'), n('2', 'run')]]]), [], A, B).createApp).toHaveLength(2));
  it('leaves everything alone when a calendar cannot be read', () => {
    const l = ln('1', 'a@2027-01-13', 'a', 'home'), p = planMany(occ(ev('a')), new Map([['work', []]]), [l], A, B); expect(quiet(p)).toEqual([]); expect(p.links).toEqual([l]);
  });
  it('leaves everything alone when one account disappears, and still reads the other', () => {
    const days = [1, 2, 3, 4].map((k) => '2027-01-1' + k), es = days.map((d, k) => ev('e' + k, d)), ls = days.map((d, k) => ln('n' + k, `e${k}@${d}`, 'e' + k, 'home', d));
    const p = planMany(occ(...es), new Map([['home', []], ['work', [n('w', 'Review')]]]), ls, A, B);
    expect(p.deleteApp).toEqual([]); expect(p.createNative).toEqual([]); expect(p.createApp).toHaveLength(1); expect(p.links).toEqual(ls);
  });
  it('sends a new plan to the caller’s calendar only once', () => expect(planMany(occ(ev('new')), new Map([['home', []], ['work', []]]), [], A, B).createNative).toHaveLength(1));

  it('leaves copies an earlier version made where they are, and shows the event once', () => {
    const key = 'meet@2027-01-13', read = new Map([['gmail', [n('1', 'meet')]], ['inbox', [n('2', 'meet', '2027-01-13', { tag: key })]]]);
    const p = planMany(occ(ev('meet')), read, [ln('1', key, 'meet', 'gmail')], A, B); expect(quiet(p)).toEqual([]); expect(p.links).toHaveLength(2);
    expect(quiet(planMany(occ(ev('meet')), read, p.links, A, B))).toEqual([]);
    // Tidying one copy away by hand keeps the event.
    expect(quiet(planMany(occ(ev('meet')), new Map([['gmail', [n('1', 'meet')]], ['inbox', []]]), p.links, A, B))).toEqual([]);
  });
  it('never deletes what the other parent has just added', () => {
    const read = new Map([['shared', [n('1', 'match', '2027-01-13', { tag: 'new@2027-01-13' })]]]);
    expect(quiet(planMany([], read, [], A, B, { has: () => false }))).toEqual([]);
    expect(planMany([], read, [], A, B, { has: () => false, adopt: true }).createApp).toHaveLength(1);
    expect(planMany([], read, [], A, B, { has: () => true }).deleteNative).toHaveLength(1);
  });
  it('leaves a copy alone when its event lives in a calendar that cannot be read', () => {
    const key = 'meet@2027-01-13', l = ln('1', key, 'meet', 'gmail');
    expect(quiet(planMany(occ(ev('meet')), new Map([['inbox', [n('2', 'meet', '2027-01-13', { tag: key })]]]), [l], A, B))).toEqual([]);
  });
});
