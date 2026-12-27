import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { setItem: async () => {}, getItem: async () => null } }));
vi.mock('react-native', () => ({ Easing: { bezier: () => 0 }, Platform: { OS: 'ios', select: (x: any) => x.ios ?? x.default } }));
vi.mock('expo', () => ({ requireOptionalNativeModule: () => null }));
const { get, occ, set, setLive } = await import('../src/data/store'), { sample } = await import('../src/data/sample'), { watchPlan } = await import('../src/widgets/watch'), { applyTap } = await import('../src/platform/watch');

const D = '2027-01-12', begin = () => { set(sample(D)); setLive({ today: D }); return watchPlan(get(), D, 8); };

it('sends the watch exactly the fields it can read', () => {
  const plan = begin(), swift = readFileSync('targets/watch/Plan.swift', 'utf8'), fields = (name: string) => [...swift.split(`struct ${name}:`)[1].split('\n  }')[0].matchAll(/^ {4}var (\w+): \w+$/gm)].map((m) => m[1]).sort();
  expect(Object.keys(plan.items[0]).sort()).toEqual(fields('Item')); expect(Object.keys(plan.pack[0]).sort()).toEqual(fields('Pack'));
  expect(readFileSync('targets/watch-widget/Plan.swift', 'utf8')).toBe(swift);
});
it('takes a lift from the watch once, and never from someone else', () => {
  const open = begin().items.find((x) => x.open)!; expect(open.kid).toBe('Leo');
  applyTap({ do: 'take', id: open.id, day: open.day });
  const now = watchPlan(get(), D, 8).items.find((x) => x.id === open.id && x.day === open.day)!; expect([now.open, now.driver]).toEqual([false, 'You']);
  set({ me: 'sarah' }); applyTap({ do: 'take', id: open.id, day: open.day });
  expect(occ(get(), D, D).find((e) => e.id === open.id)!.who).toBe('mark');
});
it('ticks a thing to pack, and a repeated tap changes nothing', () => {
  const x = begin().pack.find((p) => !p.on)!, tap = { do: 'tick', id: x.event, day: x.day, title: x.title, on: '1' };
  applyTap(tap); applyTap(tap);
  expect(watchPlan(get(), D, 8).pack.find((p) => p.event === x.event && p.title === x.title)!.on).toBe(true);
});
