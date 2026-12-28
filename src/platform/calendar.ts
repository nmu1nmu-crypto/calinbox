import * as Calendar from 'expo-calendar';
import { hhmm, mins, plus, ymd } from '../core/dates';
import type { Busy } from '../core/clash';
import { fieldsOf, planMany, type Fields, type Link, type Native } from '../core/sync';
import { iconFor } from '../core/parse';
import type { CalEvent, Override } from '../core/types';
import { changeOcc, get, getLive, log, occ, put, remove, set, setLive, setSettings, uid } from '../data/store';

export interface PhoneCalendar { id: string; name: string; account: string; canWrite: boolean }
export const hasCalendars = true;
export const allow = async () => (await Calendar.requestCalendarPermissions()).granted;
/** Whether we may already look, without asking. */
export const allowed = async () => { try { return (await Calendar.getCalendarPermissions()).granted; } catch { return false; } };
export const list = async (): Promise<PhoneCalendar[]> => (await Calendar.getCalendars(Calendar.EntityTypes.EVENT)).map((c: any) => ({ id: c.id, name: c.title || c.name || 'Calendar', account: c.source?.name || '', canWrite: !!c.allowsModifications }));

const p2 = (n: number) => String(n).padStart(2, '0');
const at = (d: string, t: string) => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8), Math.floor(mins(t) / 60), mins(t) % 60);
const day = (x: Date) => ymd(x.getFullYear(), x.getMonth() + 1, x.getDate());
const utcDay = (x: Date) => `${x.getUTCFullYear()}-${p2(x.getUTCMonth() + 1)}-${p2(x.getUTCDate())}`;
const TAG = /\[calinbox:([^\]]+)\]/;
const android = process.env.EXPO_OS === 'android';

const toNative = (e: any): Native => {
  const s = new Date(e.startDate), f = new Date(e.endDate), all = !!e.allDay;
  // Android stores all-day events as UTC midnights and an end one day later; iOS uses local time and the same day.
  const d1 = all && android ? utcDay(s) : day(s), last = new Date(f.getTime() - (all ? 1000 : 0)), d2 = all && android ? utcDay(last) : day(last);
  return { id: `${e.id}|${d1}`, tag: TAG.exec(e.notes || '')?.[1], title: e.title || 'Busy', date: d1, endDate: d2 > d1 ? d2 : undefined, start: all ? '' : hhmm(s.getHours() * 60 + s.getMinutes()), end: all ? '' : hhmm(f.getHours() * 60 + f.getMinutes()), place: e.location || '' };
};
const times = (f: Fields) => {
  const allDay = !f.start, last = f.endDate || f.date;
  if (allDay) return android ? { allDay, startDate: new Date(f.date + 'T00:00:00Z'), endDate: new Date(plus(last, 1) + 'T00:00:00Z'), timeZone: 'UTC' } : { allDay, startDate: at(f.date, '00:00'), endDate: at(last, '23:59') };
  return { allDay, startDate: at(f.date, f.start), endDate: at(last, f.end || hhmm(Math.min(1439, mins(f.start) + 60))) };
};
const details = (f: Fields) => ({ title: f.title, location: f.place, ...times(f) });

/** How far back and ahead the phone's calendars are read. */
const BACK = 31, AHEAD = 183;
let running = false, again = false;
/** Copies changes both ways between the plan and the chosen calendars. Runs when the app opens and after each change. */
export const syncCalendar = async () => {
  const s = get(), chosen = s.settings.calendars, home = s.settings.calendarId;
  if (!chosen.length || s.mode === 'sample') return;
  if (running) { again = true; return; }
  running = true;
  try {
    const found: Record<string, number> = {};
    if (!(await Calendar.getCalendarPermissions()).granted) { setLive({ found: Object.fromEntries(chosen.map((c) => [c.id, -1])) }); return; }
    const today = getLive().today, from = plus(today, -BACK), to = plus(today, AHEAD), read = new Map<string, Native[]>(), raw = new Map<string, any>(), open = new Map<string, any>();
    for (const c of chosen) {
      try {
        const cal = await Calendar.ExpoCalendar.get(c.id), list = await cal.listEvents(at(from, '00:00'), at(to, '23:59')), native: Native[] = [];
        // One odd event must not keep the rest out.
        for (const e of list) { try { const n = toNative(e); if (!/^\d{4}-\d\d-\d\d$/.test(n.date)) continue; native.push(n); raw.set(n.id, e); } catch { /* skipped */ } }
        read.set(c.id, native); open.set(c.id, cal); found[c.id] = native.length;
      } catch { found[c.id] = -1; }
    }
    setLive({ found });
    // Something may have been chosen, removed or edited while the phone was reading.
    const now = get(); if (now.settings.calendars !== chosen || now.mode === 'sample') { again = true; return; }
    const before = now.links, p = planMany(occ(now, from, to), read, before, from, to, { has: (key) => !!now.t.events[key.slice(0, key.lastIndexOf('@'))], adopt: now.mode === 'phone' });
    if (p.halted) return;
    const links: Link[] = [...p.links], name = (cal?: string) => chosen.find((c) => c.id === cal)?.name || 'Calendar', same = (a: { key: string; nativeId: string }, b: { key: string; nativeId: string }) => a.key === b.key && a.nativeId === b.nativeId;
    const target = (nid: string) => { const e: any = raw.get(nid); if (!open.get(p.calOf.get(nid) || '')?.allowsModifications) throw new Error('read only'); return e?.recurrenceRule ? e.getOccurrenceSync({ instanceStartDate: new Date(e.startDate), futureEvents: false }) : e; };
    // The plan changes first: if the phone's calendar then fails, nothing is lost.
    const occs = new Map(occ(now, from, to).map((o) => [o.key, o]));
    for (const u of p.updateApp) { const o = occs.get(u.key); if (o) { changeOcc(o, u.f as Override); if (u.f.date || u.f.start) log(`${o.title} moved`, 'Changed in ' + name(links.find((l) => l.key === u.key)?.cal)); } }
    const gone = new Set(p.deleteApp.map((d) => d.key));
    for (const key of gone) { const o = occs.get(key); if (!o) continue; if (o.repeat === 'none') remove('events', [o.id]); else changeOcc(o, { skip: true }); }
    const made = p.createApp.map((c): CalEvent => ({ ...fieldsOf(c.f), id: uid(), updatedAt: '', kid: 'all', who: '', back: '', icon: iconFor(c.f.title), needs: [], repeat: 'none', src: name(p.calOf.get(c.nativeId)) }));
    // One save for all of them, and the links straight after, so stopping half way can't import them twice.
    if (made.length) { put('events', made); made.forEach((e, k) => links.push({ key: `${e.id}@${e.date}`, nativeId: p.createApp[k].nativeId, base: p.createApp[k].f, cal: p.calOf.get(p.createApp[k].nativeId) })); set({ links: [...links] }); }
    const cal = open.get(home);
    if (cal?.allowsModifications) for (const c of p.createNative) {
      try { const e: any = await cal.createEvent({ ...details(c.f), notes: `[calinbox:${c.key}]` } as any); links.push({ key: c.key, nativeId: `${e.id}|${c.f.date}`, base: c.f, cal: home }); } catch { /* tried again next time */ }
    }
    for (const u of p.updateNative) {
      const l = links.find((x) => same(x, u));
      try { await target(u.nativeId).update(details(u.f)); if (l) l.nativeId = `${u.nativeId.split('|')[0]}|${u.f.date}`; }
      // Kept as "changed here", so a calendar we can't write to never undoes a change made in the plan.
      catch { const old = before.find((x) => same(x, u)); if (l && old) l.base = old.base; }
    }
    for (const d of p.deleteNative) { try { await target(d.nativeId).delete(); } catch { const old = before.find((x) => same(x, d)); if (old) links.push(old); } }
    // If a calendar was switched off meanwhile, its links must not come back.
    const still = new Set(get().settings.calendars.map((c) => c.id)); set({ links: links.filter((l) => still.has(l.cal || '')) });
  } catch (e) { setLive({ found: Object.fromEntries(chosen.map((c) => [c.id, -1])) }); console.warn('Calendar sync stopped', e); } finally { running = false; if (again) { again = false; void syncCalendar(); } }
};
/** Switches a calendar on or off. Off takes the events that came from it out of the plan; the calendar itself isn't touched. */
export const chooseCalendar = (c: PhoneCalendar, on: boolean) => {
  const s = get(), { calendars, calendarId, busyIds } = s.settings;
  if (on) { setSettings({ calendars: [...calendars, { id: c.id, name: c.name }], calendarId: calendarId || (c.canWrite ? c.id : ''), busyIds: busyIds.filter((x) => x !== c.id) }); return; }
  const name = calendars.find((x) => x.id === c.id)?.name, elsewhere = new Set(s.links.filter((l) => l.cal !== c.id).map((l) => l.key));
  const ids = s.links.filter((l) => l.cal === c.id && !elsewhere.has(l.key)).map((l) => l.key.slice(0, l.key.lastIndexOf('@'))).filter((id) => { const e = s.t.events[id]; return e && !e.deleted && e.src === name; });
  set({ links: s.links.filter((l) => l.cal !== c.id) });
  setSettings({ calendars: calendars.filter((x) => x.id !== c.id), calendarId: calendarId === c.id ? '' : calendarId });
  if (ids.length) remove('events', ids);
};
/** Work calendars: only the times are kept, in memory, on this phone. */
export const readBusy = async () => {
  const s = get(); if (!s.settings.busyIds.length) return setLive({ busy: [] });
  try {
    if (!(await Calendar.getCalendarPermissions()).granted) return;
    const today = getLive().today, ev = await Calendar.listEvents(s.settings.busyIds, at(today, '00:00'), at(plus(today, 60), '23:59'));
    const busy: Busy[] = ev.filter((e: any) => !e.allDay && e.availability !== 'free').map((e) => { const n = toNative(e); return { personId: s.me, date: n.date, start: n.start, end: n.endDate ? '23:59' : n.end }; });
    setLive({ busy });
  } catch { /* keep what we had */ }
};
