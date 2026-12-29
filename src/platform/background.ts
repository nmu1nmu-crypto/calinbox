import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { localToday } from '../core/dates';
import { flush, getLive, load, setLive } from '../data/store';
import { updateWidgets } from '../widgets';
import { planAlerts } from './alerts';
import { syncCalendar } from './calendar';
import { toWatch } from './watch';

const NAME = 'keep-plan-fresh';
const freshen = async () => { if (!getLive().ready) await load(); setLive({ today: localToday() }); const { sync } = await import('../data/remote'); await sync(); await syncCalendar(); await planAlerts(); updateWidgets(); toWatch(); await flush(); };
// Runs when an alert arrives, so the watch and widgets show the change without opening the app.
const ALERT = 'alert-arrived';
TaskManager.defineTask(ALERT, async () => { try { await freshen(); return Notifications.BackgroundNotificationTaskResult.NewData; } catch { return Notifications.BackgroundNotificationTaskResult.Failed; } });
// Runs a few times a day when the phone allows it, so reminders and widgets don't go stale.
TaskManager.defineTask(NAME, async () => {
  try { await freshen(); return BackgroundTask.BackgroundTaskResult.Success; } catch { return BackgroundTask.BackgroundTaskResult.Failed; }
});
export const keepFresh = async () => {
  try { await Notifications.registerTaskAsync(ALERT); } catch { /* not allowed on this phone */ }
  try { await BackgroundTask.registerTaskAsync(NAME, { minimumInterval: 180 }); } catch { /* not allowed on this phone */ } };
