import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { setItem: async () => {}, getItem: async () => null } }));
vi.mock('react-native', () => ({ Easing: { bezier: () => 0 }, Platform: { OS: 'ios', select: (x: any) => x.ios ?? x.default } }));
vi.mock('expo-router', () => ({ router: { push: () => {} } }));
const { answerAsk, askLift, askable, asksFor, asksForMe, get, isKid, occ, patch, set, setDriver, setLive } = await import('../src/data/store'), { sample } = await import('../src/data/sample'), { canRead, isPaid, readsLeft } = await import('../src/data/plan'), { watchPlan } = await import('../src/widgets/watch');

const D = '2027-01-12', swim = () => occ(get(), D, D).find((e) => e.id === 'swim')!;
beforeEach(() => { set(sample(D)); setLive({ today: D }); });

describe('asking for a lift', () => {
  it('reaches the person asked, and only them', () => { expect(asksForMe(get(), D).map((x) => x.a.id)).toEqual(['q1']); set({ me: 'sarah' }); expect(asksForMe(get(), D)).toEqual([]); answerAsk('q1', true); expect(swim().who).toBe(''); });
  it('goes away once someone else is taking them', () => { setDriver(swim(), 'who', 'sarah'); expect(asksForMe(get(), D)).toEqual([]); expect(asksFor(get(), swim(), 'who')).toEqual([]); });
  it('does not ask twice while waiting, and sends a new question after a no', () => {
    set({ me: 'sarah' }); askLift(swim(), 'who', 'mark'); expect(asksFor(get(), swim(), 'who').map((a) => a.id)).toEqual(['q1']);
    set({ me: 'mark' }); answerAsk('q1', false); set({ me: 'sarah' }); askLift(swim(), 'who', 'mark');
    const now = asksFor(get(), swim(), 'who'); expect(now).toHaveLength(1); expect(now[0].id).not.toBe('q1'); expect(now[0].state).toBe('open');
  });
  it('keeps questions about past days out of the way', () => { expect(asksForMe(get(), '2027-01-13')).toEqual([]); });
});
describe('an older child', () => {
  it('can ask grown-ups who have joined, and gets no lifts to take on the watch', () => {
    set({ mode: 'account', me: 'leo' }); patch('people', 'mark', { userId: 'u1' });
    expect(isKid(get())).toBe(true); expect(askable(get()).map((p) => p.id)).toEqual(['mark']); expect(watchPlan(get(), D, 8).items.some((x) => x.open)).toBe(false);
  });
});
describe('the free plan', () => {
  it('is unlimited until payments are switched on', () => { set({ reads: { month: '2027-01', n: 500 } }); expect(canRead(get(), D)).toBe(true); });
  it('counts by the month, and a paid plan lifts the limit', () => {
    set({ reads: { month: '2027-01', n: 9 } }); expect(readsLeft(get(), D, true)).toBe(1); set({ reads: { month: '2027-01', n: 12 } }); expect(canRead(get(), D, true)).toBe(false); expect(canRead(get(), '2027-02-01', true)).toBe(true);
    set({ paidUntil: '2999-01-01T00:00:00Z' }); expect(canRead(get(), D, true)).toBe(true); expect(isPaid({ ...get(), paidUntil: '2020-01-01T00:00:00Z' })).toBe(false);
  });
});
