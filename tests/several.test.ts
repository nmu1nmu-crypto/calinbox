import { expect, it, vi } from 'vitest';
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { setItem: async () => {}, getItem: async () => null } }));
vi.mock('react-native', () => ({ Easing: { bezier: () => 0 }, Platform: { OS: 'ios', select: (x: any) => x.ios ?? x.default } }));
vi.mock('expo', () => ({ requireOptionalNativeModule: () => null }));
const { addItems, approve, askLine, changeOcc, forName, get, occ, people, set, setLive } = await import('../src/data/store'), { sample } = await import('../src/data/sample'), { watchPlan } = await import('../src/widgets/watch'), { nextProps } = await import('../src/widgets/props');
import { liftsToSort, warnFor } from '../src/core/clash';
import { lanes } from '../src/core/layout';
import { applyNote, blank, parse } from '../src/core/parse';
import { forIds, toggleFor } from '../src/core/who';
import type { Occ } from '../src/core/types';

const D = '2027-01-12', order = ['leo', 'mia', 'mark', 'sarah'];
const begin = () => { set(sample(D)); setLive({ today: D }); return people(get()); };
const E = (kid: string, also: string[], more: Partial<Occ> = {}): Occ => ({ id: 'p', key: 'p', day: D, date: D, start: '10:00', end: '11:00', title: 'Party', kid, also, who: '', back: '', icon: 'cake', place: '', needs: [], repeat: 'none', updatedAt: '', ...more });
const lane = (e: Occ, all = people(get())) => { const L = lanes([e], all); return { who: L.blocks.map((b) => [all[b.col].id, b.t]), asks: L.asks.map((a) => a.person.id) }; };

it('adds and removes people as faces are tapped', () => {
  let f = toggleFor({ kid: 'all' }, 'mia', order); expect(f).toEqual({ kid: 'mia', also: [] });
  f = toggleFor(f, 'leo', order); expect(f).toEqual({ kid: 'leo', also: ['mia'] });
  expect(toggleFor(f, 'all', order)).toEqual({ kid: 'all', also: [] });
  f = toggleFor(f, 'leo', order); expect(f).toEqual({ kid: 'mia', also: [] }); expect(toggleFor(f, 'mia', order)).toEqual({ kid: 'all', also: [] });
});
it('shows a plan in each person’s column, with one lift to sort', () => {
  const all = begin(), both = E('leo', ['mia']);
  expect(lane(both)).toEqual({ who: [['leo', 'Party'], ['mia', 'Party']], asks: ['mark', 'sarah'] }); expect(liftsToSort([both], all)).toHaveLength(1);
  expect(lane({ ...both, who: 'mark', back: 'mark' }).who).toContainEqual(['mark', 'Takes Leo and Mia']);
});
it('asks nobody to drive when a grown-up is going', () => {
  const all = begin();
  for (const e of [E('mark', ['sarah']), E('leo', ['mark'])]) { expect(liftsToSort([e], all)).toEqual([]); expect(lane(e).asks).toEqual([]); expect(lane(e).who).toHaveLength(2); }
  expect(lane(E('leo', ['mark'], { who: 'mark', back: 'mark' })).who).toEqual([['mark', 'Party'], ['leo', 'Party']].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])));
});
it('warns when any of them is busy', () => {
  const all = begin(), other = E('mia', [], { id: 'x', title: 'Ballet' });
  expect(warnFor({ ...E('leo', ['mia']), who: '' }, [other], [], all)).toMatch(/Mia has “Ballet”/); expect(warnFor(E('leo', []), [other], [], all)).toBe('');
});
it('saves everyone, and leaves out a driver when only grown-ups go', () => {
  begin(); const item = { ...blank('2027-01-16'), title: 'Dinner', start: '19:00', end: '21:00', src: 'Typed in', text: '', at: new Date().toISOString(), reader: 'typed' as const };
  addItems([{ ...item, id: 'i1', kid: 'mark', also: ['sarah'], who: 'mark' }]); expect(approve('i1')).toBe(true);
  addItems([{ ...item, id: 'i2', title: 'Panto', kid: 'leo', also: ['mia'], who: 'mark' }]); approve('i2');
  const got = occ(get(), '2027-01-16', '2027-01-16'), dinner = got.find((e) => e.title === 'Dinner')!, panto = got.find((e) => e.title === 'Panto')!;
  expect([forIds(dinner), dinner.who, forName(get(), dinner)]).toEqual([['mark', 'sarah'], '', 'Mark and Sarah']); expect([forIds(panto), panto.who]).toEqual([['leo', 'mia'], 'mark']);
});
it('changes who it is for on one date only, and back again', () => {
  begin(); const swim = (d: string) => occ(get(), d, d).find((e) => e.id === 'swim')!;
  changeOcc(swim(D), { kid: 'leo', also: ['mia'] }); expect(forIds(swim(D))).toEqual(['leo', 'mia']); expect(forIds(swim('2027-01-19'))).toEqual(['leo']);
  expect(askLine(get(), get().t.asks.q1, swim(D))).toBe('Can you take Leo and Mia?'); expect(watchPlan(get(), D, 8).items.find((x) => x.id === 'swim')!.kid).toBe('Leo and Mia'); expect(nextProps(get(), D, '16:00').note).toBe('Leo and Mia need a driver');
  changeOcc(swim(D), { kid: 'mia', also: [] }); expect(forIds(swim(D))).toEqual(['mia']);
});
it.each([
  ['Panto on Saturday at 2pm for Leo and Mia', ['leo', 'mia']], ['Party on Saturday at 7pm, Mark and Sarah', ['mark', 'sarah']], ['Both kids have the dentist on Friday at 3pm', ['leo', 'mia']],
  ['Swimming on Friday at 4pm. Thanks, Mark', ['all']], ['Mark is taking Leo swimming on Friday at 4pm', ['leo']],
])('picks the people out of "%s"', (t, want) => { const all = begin(); expect(forIds(parse(t, { today: D, people: all })[0])).toEqual(want); });
it('takes a correction naming two people', () => { const all = begin(), d = { ...blank(D), title: 'Party', start: '10:00' }; expect(forIds(applyNote(d, 'it’s for Mark and Sarah', { today: D, people: all }).draft)).toEqual(['mark', 'sarah']); expect(forIds(applyNote(d, 'both children', { today: D, people: all }).draft)).toEqual(['leo', 'mia']); });
