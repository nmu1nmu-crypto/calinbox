import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { followLinks } from '../src/platform/links';

const { phone, listen } = vi.hoisted(() => {
  const phone = { link: null as string | null, on: {} as Record<string, (x?: unknown) => void> };
  return { phone, listen: (k: string) => (_: string, f: () => void) => { phone.on[k] = f; return { remove: () => { delete phone.on[k]; } }; } };
});
vi.mock('expo-linking', () => ({ addEventListener: listen('router'), getLinkingURL: () => phone.link, clearInitialURL: () => { phone.link = null; } }));
vi.mock('expo', () => ({ requireOptionalNativeModule: () => ({ addListener: listen('native') }) }));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' }, AppState: { addEventListener: listen('state') } }));

describe('links from widgets', () => {
  const went: string[] = []; let stop = () => {};
  beforeEach(() => { vi.useFakeTimers(); went.length = 0; phone.link = 'calinbox:///today'; stop = followLinks((p) => went.push(p)); });
  afterEach(() => { stop(); vi.useRealTimers(); });
  it('leaves the link that started the app to the router', () => { phone.on.state('active'); vi.runAllTimers(); expect(went).toEqual([]); });
  it('follows a link once when the phone announces it', () => { phone.link = 'calinbox:///inbox'; phone.on.native(); phone.on.router(); phone.on.state('active'); vi.runAllTimers(); expect(went).toEqual(['/inbox']); });
  it('still follows a link that arrives late with no announcement', () => { phone.on.state('active'); vi.advanceTimersByTime(3000); phone.link = 'calinbox:///inbox'; vi.runAllTimers(); expect(went).toEqual(['/inbox']); });
  it('ignores links that are not ours, and stops when asked', () => { phone.link = 'https://example.com/inbox'; phone.on.native(); expect(went).toEqual([]); stop(); expect(Object.keys(phone.on)).toEqual([]); });
});
