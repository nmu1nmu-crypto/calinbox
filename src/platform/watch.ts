/** Keeps the Apple Watch app up to date and applies what was tapped there. Does nothing on other devices. */
import { requireOptionalNativeModule } from 'expo';
import { plus } from '../core/dates';
import { answerAsk, get, getLive, isKid, occ, setDriver, tickNeed } from '../data/store';
import { watchPlan } from '../widgets/watch';

type Tap = { do?: string; id?: string; day?: string; title?: string; on?: string };
interface WatchLink { send(plan: string): void; taps(): Tap[]; addListener(name: 'onTap', f: () => void): { remove(): void } }
const link = requireOptionalNativeModule<WatchLink>('WatchLink');

export const toWatch = () => { try { link?.send(JSON.stringify(watchPlan(get(), getLive().today, new Date().getHours()))); } catch { /* the watch catches up next time */ } };
export const applyTap = (t: Tap) => {
  const s = get(), today = getLive().today;
  if (t.do === 'answer') { answerAsk(t.id || '', t.on === '1'); return; }
  const o = occ(s, plus(today, -7), plus(today, 7)).find((e) => e.id === t.id && e.day === t.day); if (!o) return;
  // Someone may have taken the lift while the watch was out of reach. The first one keeps it.
  if (t.do === 'take' && !o.who && s.me && !isKid(s)) setDriver(o, 'who', s.me);
  if (t.do === 'tick') { const n = o.needs.find((x) => x.t === t.title); if (n && n.on !== (t.on === '1')) tickNeed(o, n.t); }
};
export const fromWatch = (after: () => void) => {
  if (!link) return;
  const read = () => { try { link.taps().forEach(applyTap); } catch { /* next time */ } after(); };
  link.addListener('onTap', read); read();
};
