import { router } from 'expo-router';
import { Platform } from 'react-native';
import { MON } from '../core/dates';
import { PAY } from '../pay';
import { isKid, say, type State } from './store';

export const payKey = Platform.OS === 'ios' ? PAY.ios : Platform.OS === 'android' ? PAY.android : '';
/** Without a key there is nothing to buy, so nothing is limited. */
export const hasPlans = !!payKey;
export const isPaid = (s: State, now = Date.now()) => !!s.paidUntil && Date.parse(s.paidUntil) > now;
export const readsLeft = (s: State, today: string, on = hasPlans) => (!on || isPaid(s) ? Infinity : Math.max(0, PAY.freeReads - (s.reads.month === today.slice(0, 7) ? s.reads.n : 0)));
export const canRead = (s: State, today: string, on = hasPlans) => readsLeft(s, today, on) > 0;
export const planLine = (s: State) => { if (!isPaid(s)) return 'Free'; const d = new Date(s.paidUntil); return d.getFullYear() > 9000 ? 'Family' : `Family, until ${d.getDate()} ${MON[d.getMonth()].slice(0, 3)}`; };
export const full = (s: State) => { if (isKid(s)) say(`Your family has the free plan, which reads ${PAY.freeReads} things a month. You can still type events in, or ask a grown-up.`); else router.push('/plan'); };
