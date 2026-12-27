import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { localToday } from '../core/dates';
import { flush, getLive, load, setLive } from '../data/store';
import { updateWidgets } from '../widgets';
import { planAlerts } from './alerts';
import { syncCalendar } from './calendar';

const NAME = 'keep-plan-fresh';
// Runs a few times a day when the phone allows it, so reminders and widgets don't go stale.
TaskManager.defineTask(NAME, async () => {
  try { if (!getLive().ready) await load(); setLive({ today: localToday() }); const { sync } = await import('../data/remote'); await sync(); await syncCalendar(); await planAlerts(); updateWidgets(); await flush(); return BackgroundTask.BackgroundTaskResult.Success; } catch { return BackgroundTask.BackgroundTaskResult.Failed; }
});
export const keepFresh = async () => { try { await BackgroundTask.registerTaskAsync(NAME, { minimumInterval: 180 }); } catch { /* not allowed on this phone */ } };
