import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { plus } from '../core/dates';
import { onDay } from '../core/recur';
import { get, getLive, occ } from '../data/store';

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });

/** 'on', 'ask' while the phone would still show its question, or 'off' once the person has said no and only the phone's settings can change it. */
export const alertState = async (): Promise<'on' | 'ask' | 'off'> => { try { const p = await Notifications.getPermissionsAsync(); return p.granted ? 'on' : p.canAskAgain ? 'ask' : 'off'; } catch { return 'on'; } };
export const allowAlerts = async () => (await Notifications.requestPermissionsAsync()).granted;
const at = (d: string, h: number) => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8), h, 0, 0);
const many = (n: number, one: string, more: string) => (n === 1 ? `1 ${one}` : `${n} ${more}`);

/** Plans the next week of reminders on the phone itself. They never name a child, a place or an event. */
export const planAlerts = async () => {
  const s = get(), { morning, pack } = s.settings.alerts, today = getLive().today;
  try {
    if (s.mode === 'sample' || !(await Notifications.getPermissionsAsync()).granted) return;
    const old = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(old.filter((n) => n.content.data?.plan).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
    const list = occ(s, today, plus(today, 8)), now = Date.now();
    const add = async (date: Date, title: string, body: string, url: string) => { if (date.getTime() > now + 60000) await Notifications.scheduleNotificationAsync({ content: { title, body, data: { plan: true, url } }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date } }); };
    for (let k = 0; k < 7; k++) {
      const d = plus(today, k), n = onDay(list, d).length, bring = onDay(list, plus(d, 1)).flatMap((e) => e.needs).length;
      if (morning && n) await add(at(d, 7), 'Today’s plan is ready', `${many(n, 'thing', 'things')} on today. Open to see who’s doing what.`, '/today');
      if (pack && bring) await add(at(d, 19), 'Pack for tomorrow', `${many(bring, 'thing', 'things')} to get ready tonight.`, '/today');
    }
  } catch { /* alerts are a nicety; the plan still works */ }
};
/** The address the server uses to say "something changed": Apple's or Google's code for this phone. Android has none until the app is built with Google's file (see README). */
export const pushToken = async (): Promise<string> => {
  if (Platform.OS === 'android' && !Constants.expoConfig?.extra?.googleAlerts) return '';
  try {
    if (!(await Notifications.getPermissionsAsync()).granted) return '';
    // eslint-disable-next-line import/namespace -- it is there, but lint can’t follow the way the package exports it
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('family', { name: 'Family', importance: Notifications.AndroidImportance.HIGH });
    return `${Platform.OS}:${(await Notifications.getDevicePushTokenAsync()).data}`;
  } catch (e) { console.warn('This phone could not register for alerts', e); return ''; }
};
export const onOpenAlert = (go: (url: string) => void) => {
  const read = (r: Notifications.NotificationResponse | null) => { const u = r?.notification.request.content.data?.url; if (typeof u === 'string' && /^\/(today|inbox|calendar|messages)$/.test(u)) go(u); };
  read(Notifications.getLastNotificationResponse()); const x = Notifications.addNotificationResponseReceivedListener(read); return () => x.remove();
};
