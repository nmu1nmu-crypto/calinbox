/** The phone's calendars are played by a small stand-in, so the whole path from switch to plan is checked. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fresh, get, load, occ, put, rows, set, setLive } from '../src/data/store';
import { chooseCalendar, syncCalendar } from '../src/platform/calendar';

const phone = vi.hoisted(() => ({ cals: new Map<string, { write: boolean; events: any[]; broken?: boolean }>(), n: 0, saved: null as string | null }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: async () => phone.saved, setItem: async () => {} } }));
vi.mock('expo-calendar', () => {
  const event = (cal: any, d: any) => { const e: any = { id: 'x' + ++phone.n, notes: '', allDay: false, location: '', ...d }; e.update = async (p: any) => Object.assign(e, p); e.delete = async () => { cal.events = cal.events.filter((x: any) => x !== e); }; e.getOccurrenceSync = () => e; return e; };
  const get = async (id: string) => { const c = phone.cals.get(id); if (!c || c.broken) throw new Error('gone'); return { id, allowsModifications: c.write, listEvents: async () => c.events.map((e) => (e.update ? e : Object.assign(e, event(c, e)))), createEvent: async (d: any) => { const e = event(c, d); c.events.push(e); return e; } }; };
  return { ExpoCalendar: { get }, getCalendarPermissions: async () => ({ granted: true }), requestCalendarPermissions: async () => ({ granted: true }), listEvents: async () => [], EntityTypes: { EVENT: 'event' } };
});

const T = '2027-01-10', ev = (title: string, day: string, h = 16) => ({ title, startDate: `${day}T${h}:00:00`, endDate: `${day}T${h + 1}:00:00` });
const cal = (id: string, canWrite = true) => ({ id, name: id, account: 'A', canWrite });
const titles = () => rows(get(), 'events').map((e) => e.title).sort();
const on = async (c: ReturnType<typeof cal>) => { chooseCalendar(c, true); await syncCalendar(); };
const mine = (title: string) => put('events', [{ id: title, title, date: '2027-01-14', start: '09:00', end: '10:00', place: '', kid: 'all', who: '', back: '', icon: 'star', needs: [], repeat: 'none' }]);

beforeEach(() => {
  set({ ...fresh(), mode: 'phone', onboarded: true }); setLive({ today: T, found: {} });
  phone.cals = new Map([['Gmail', { write: true, events: [ev('Padel', '2027-01-13'), ev('Physio', '2027-01-20')] }], ['Family', { write: true, events: [ev('Skiing', '2027-01-15')] }], ['Holidays', { write: false, events: [ev('Bank holiday', '2027-01-18')] }]]);
});

describe('phone calendars', () => {
  it('brings in the events of every calendar that is on', async () => { await on(cal('Gmail')); await on(cal('Family')); await on(cal('Holidays', false)); expect(titles()).toEqual(['Bank holiday', 'Padel', 'Physio', 'Skiing']); expect(get().settings.calendarId).toBe('Gmail'); });
  it('leaves the calendars themselves alone and settles', async () => { await on(cal('Gmail')); await on(cal('Family')); await syncCalendar(); expect(phone.cals.get('Gmail')!.events).toHaveLength(2); expect(phone.cals.get('Family')!.events).toHaveLength(1); expect(titles()).toHaveLength(3); });
  it('copies a new plan to the chosen calendar only', async () => { await on(cal('Gmail')); await on(cal('Family')); mine('Match'); await syncCalendar(); await syncCalendar(); expect(phone.cals.get('Gmail')!.events.map((e) => e.title)).toContain('Match'); expect(phone.cals.get('Family')!.events).toHaveLength(1); expect(titles().filter((t) => t === 'Match')).toHaveLength(1); });
  it('takes events out again when a calendar is switched off, but keeps plans made here', async () => { await on(cal('Gmail')); mine('Match'); await syncCalendar(); await on(cal('Family')); chooseCalendar(cal('Gmail'), false); await syncCalendar(); expect(titles()).toEqual(['Match', 'Skiing']); expect(phone.cals.get('Gmail')!.events).toHaveLength(3); });
  it('never deletes or undoes anything over a calendar that cannot be written to', async () => {
    await on(cal('Holidays', false)); const e = rows(get(), 'events')[0]; put('events', [{ ...e, title: 'Day off' }]); await syncCalendar(); await syncCalendar(); expect(titles()).toEqual(['Day off']); expect(phone.cals.get('Holidays')!.events[0].title).toBe('Bank holiday');
    put('events', [{ ...e, deleted: true }]); await syncCalendar(); await syncCalendar(); expect(titles()).toEqual([]);
  });
  it('keeps the plan when a calendar cannot be read', async () => { await on(cal('Gmail')); phone.cals.get('Gmail')!.broken = true; await on(cal('Family')); expect(titles()).toEqual(['Padel', 'Physio', 'Skiing']); });
  it('gets past an event it cannot make sense of', async () => { phone.cals.get('Gmail')!.events.unshift({ title: 'Odd', startDate: 'nonsense', endDate: 'nonsense' }); await on(cal('Gmail')); expect(titles()).toEqual(['Padel', 'Physio']); });
  it('carries on from the single calendar of the first version', async () => {
    await on(cal('Gmail')); const old: any = JSON.parse(JSON.stringify(get())); old.settings.calendarName = 'Gmail'; delete old.settings.calendars; old.links.forEach((l: any) => delete l.cal);
    phone.saved = JSON.stringify(old); await load(); expect(get().settings.calendars).toEqual([{ id: 'Gmail', name: 'Gmail' }]); await syncCalendar(); expect(titles()).toEqual(['Padel', 'Physio']); expect(occ(get(), T, '2027-02-01')).toHaveLength(2); phone.saved = null;
  });

  it('updates safely from a first version that had copied events between calendars', async () => {
    await on(cal('Gmail')); const old: any = JSON.parse(JSON.stringify(get())); old.settings.calendarName = 'Gmail'; delete old.settings.calendars; old.links.forEach((l: any) => delete l.cal);
    phone.cals.get('Family')!.events.push({ ...ev('Padel', '2027-01-13'), notes: `[calinbox:${old.links[0].key}]` });
    phone.saved = JSON.stringify(old); await load(); await on(cal('Family')); await syncCalendar();
    expect(titles()).toEqual(['Padel', 'Physio', 'Skiing']); expect(phone.cals.get('Family')!.events).toHaveLength(2); expect(phone.cals.get('Gmail')!.events).toHaveLength(2); phone.saved = null;
  });
});
