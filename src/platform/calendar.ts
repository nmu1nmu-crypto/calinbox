import * as Calendar from 'expo-calendar';
import { hhmm, mins, plus, ymd } from '../core/dates';
import type { Busy } from '../core/clash';
import { fieldsOf, plan, type Fields, type Link, type Native } from '../core/sync';
import { iconFor } from '../core/parse';
import type { CalEvent, Override } from '../core/types';
import { changeOcc, deleteOcc, get, getLive, log, occ, put, set, setLive, setSettings, uid } from '../data/store';

export interface PhoneCalendar { id: string; name: string; account: string; canWrite: boolean }
export const hasCalendars = true;
export const allow = async () => (await Calendar.requestCalendarPermissions()).granted;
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

let running = false;
/** Copies changes both ways between the plan and the chosen calendar. Runs when the app opens and after each change. */
export const syncCalendar = async () => {
  const s = get(), id = s.settings.calendarId;
  if (running || !id || s.mode === 'sample') return;
  running = true;
  try {
    if (!(await Calendar.getCalendarPermissions()).granted) return;
    const today = getLive().today, from = plus(today, -7), to = plus(today, 120);
    const cal = await Calendar.ExpoCalendar.get(id);
    const read = await cal.listEvents(at(from, '00:00'), at(to, '23:59'));
    const native = read.map(toNative), raw = new Map(read.map((e: any, k: number) => [native[k].id, e]));
    const p = plan(occ(get(), from, to), native, s.links, from, to);
    if (p.halted) { setSettings({ calendarId: '', calendarName: '' }); set({ links: [] }); return; }
    const links: Link[] = [...p.links];
    const target = (nid: string) => { const e: any = raw.get(nid); return e?.recurrenceRule ? e.getOccurrenceSync({ instanceStartDate: new Date(e.startDate), futureEvents: false }) : e; };
    // The plan changes first: if the phone's calendar then fails, nothing is lost.
    const occs = new Map(occ(get(), from, to).map((o) => [o.key, o]));
    for (const u of p.updateApp) { const o = occs.get(u.key); if (o) { changeOcc(o, u.f as Override); if (u.f.date || u.f.start) log(`${o.title} moved`, 'Changed in ' + s.settings.calendarName); } }
    for (const d of p.deleteApp) { const o = occs.get(d.key); if (o) deleteOcc(o, false); }
    for (const c of p.createApp) {
      const e: CalEvent = { ...fieldsOf(c.f), id: uid(), updatedAt: '', kid: 'all', who: '', back: '', icon: iconFor(c.f.title), needs: [], repeat: 'none', src: s.settings.calendarName };
      put('events', [e]); links.push({ key: `${e.id}@${e.date}`, nativeId: c.nativeId, base: c.f });
    }
    for (const c of p.createNative) {
      try { const e: any = await cal.createEvent({ ...details(c.f), notes: `[calinbox:${c.key}]` } as any); links.push({ key: c.key, nativeId: `${e.id}|${c.f.date}`, base: c.f }); } catch { /* tried again next time */ }
    }
    for (const u of p.updateNative) {
      try { await target(u.nativeId)?.update(details(u.f)); const l = links.find((x) => x.key === u.key); if (l) l.nativeId = `${u.nativeId.split('|')[0]}|${u.f.date}`; }
      catch { const l = links.find((x) => x.key === u.key), old = s.links.find((x) => x.key === u.key); if (l && old) l.base = old.base; }
    }
    for (const d of p.deleteNative) { try { await target(d.nativeId)?.delete(); } catch { const old = s.links.find((x) => x.key === d.key); if (old) links.push(old); } }
    set({ links });
  } catch { /* the calendar isn't reachable right now */ } finally { running = false; }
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
