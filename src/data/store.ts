import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { TABLES, type Activity, type Ask, type CalEvent, type ID, type InboxItem, type Message, type Occ, type Override, type Person, type Private, type Tables, type TableName, type Who } from '../core/types';
import { clock, dayName, dayShort, diff, localToday, plus } from '../core/dates';
import { closedDays, expand, onDay } from '../core/recur';
import { forIds, going, list, noDriver, overlap, type For } from '../core/who';
import type { Busy } from '../core/clash';
import type { Link } from '../core/sync';
import { BRAND } from '../brand';

export interface Settings {
  ai: boolean | null;                       // null until the parent has chosen
  calendars: { id: string; name: string }[]; // phone calendars whose events are part of the plan
  calendarId: string;                       // the one new plans are added to, or '' for none
  busyIds: string[];                        // work calendars: only busy times are read
  mods: { shop: boolean; meals: boolean; chores: boolean };
  alerts: { morning: boolean; pack: boolean; changes: boolean; messages: boolean; asks: boolean; fresh: boolean };
}
export interface State {
  v: 1;
  mode: 'none' | 'sample' | 'phone' | 'account';
  onboarded: boolean;
  me: ID; familyId: string; mailName: string;
  t: { [K in TableName]: Record<ID, Tables[K]> };
  /** Changes not yet sent, as "table:id" to the time of the change. */
  dirty: Record<string, string>;
  cursor: number;
  inbox: InboxItem[];
  settings: Settings;
  links: Link[];
  hints: Record<string, Who>;
  seenChanges: string;
  sitter: { url: string; expires: string } | null;
  /** When the family's paid plan ends, or '' without one. */
  paidUntil: string;
  /** How many things this phone has read this month, for the free plan. */
  reads: { month: string; n: number };
  /** The person said not now to alerts on this phone. */
  noAlerts: boolean;
  /** Private messages, how far this phone has read them from the server, and when each conversation was last opened. */
  dms: Private[]; dmCursor: number; dmSeen: Record<string, string>;
  /** Changes and other people's messages this person has cleared from their own view, on this device only. */
  hidden: ID[];
}
export interface Live { ready: boolean; toast: string; undo: (() => void) | null; reading: boolean; busy: Busy[]; today: string; /** Whether this phone may show alerts. */ alerts: 'on' | 'ask' | 'off'; syncing: '' | 'on' | 'offline'; /** Events found in each phone calendar, or -1 when it can't be read. */ found: Record<string, number>; panel: { id: ID; day: string } | null }

const empty = (): State['t'] => Object.fromEntries(TABLES.map((k) => [k, {}])) as State['t'];
export const fresh = (): State => ({
  v: 1, mode: 'none', onboarded: false, me: '', familyId: '', mailName: '', t: empty(), dirty: {}, cursor: 0, inbox: [],
  settings: { ai: null, calendars: [], calendarId: '', busyIds: [], mods: { shop: true, meals: true, chores: true }, alerts: { morning: true, pack: true, changes: true, messages: true, asks: true, fresh: true } },
  links: [], hints: {}, seenChanges: '', sitter: null, paidUntil: '', reads: { month: '', n: 0 }, noAlerts: false, dms: [], dmCursor: 0, dmSeen: {}, hidden: [],
});

const KEY = 'plan-v1';
let state = fresh();
let live: Live = { ready: false, toast: '', undo: null, reading: false, busy: [], today: localToday(), alerts: 'on', syncing: '', found: {}, panel: null };
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
let timer: ReturnType<typeof setTimeout> | undefined;

/** Called after local changes, so sync and reminders can follow. */
export const afterChange = new Set<() => void>();

const save = () => { clearTimeout(timer); timer = setTimeout(() => { void flush(); }, 150); };
export const flush = async () => { clearTimeout(timer); try { await AsyncStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full: the plan is still in memory */ } };

export const get = () => state;
export const getLive = () => live;
export const set = (p: Partial<State> | ((s: State) => Partial<State>)) => { state = { ...state, ...(typeof p === 'function' ? p(state) : p) }; save(); tell(); };
export const setLive = (p: Partial<Live>) => { live = { ...live, ...p }; tell(); };
export const setSettings = (p: Partial<Settings>) => { set((s) => ({ settings: { ...s.settings, ...p } })); afterChange.forEach((f) => f()); };
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useStore = () => useSyncExternalStore(sub, get, get);
export const useLive = () => useSyncExternalStore(sub, getLive, getLive);

/** Plans saved by the first version had a single calendar. */
const oneCalendar = (s: any) => {
  const c = s.settings; if (!c || c.calendars) return;
  c.calendars = c.calendarId ? [{ id: c.calendarId, name: c.calendarName || 'Calendar' }] : [];
  s.links = (s.links || []).map((l: Link) => ({ ...l, cal: c.calendarId })); delete c.calendarName;
};
export const load = async () => {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) { const s = JSON.parse(raw); if (s?.v === 1) { const f = fresh(); oneCalendar(s); state = { ...f, ...s, t: { ...f.t, ...s.t }, settings: { ...f.settings, ...s.settings, alerts: { ...f.settings.alerts, ...s.settings?.alerts } } }; } }
  } catch { /* unreadable: start again rather than crash */ }
  // Whatever was waiting for more than 7 days goes, original included.
  const cut = new Date(Date.now() - 7 * 864e5).toISOString();
  const old = state.inbox.filter((i) => i.at < cut);
  if (old.length) { old.forEach((i) => i.image && dropFile(i.image)); state = { ...state, inbox: state.inbox.filter((i) => i.at >= cut) }; }
  setLive({ ready: true });
};
/** Set by the platform layer, which knows how to delete a file. */
let dropFile: (uri: string) => void = () => {};
export const onDropFile = (f: (uri: string) => void) => { dropFile = f; };

export const uid = (): ID => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : 'xxxxxxxxxxxxxxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 36).toString(36)));
export const stamp = () => new Date().toISOString();

/** How long undo is offered. */
export const UNDO = 7000;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export const say = (toast: string, undo: (() => void) | null = null) => { clearTimeout(toastTimer); setLive({ toast, undo }); toastTimer = setTimeout(() => setLive({ toast: '', undo: null }), undo ? UNDO : 4500); };
export const hush = () => { clearTimeout(toastTimer); setLive({ toast: '', undo: null }); };

// ------------------------------------------------------------------ rows
type Bare<K extends TableName> = Omit<Tables[K], 'updatedAt'> & { updatedAt?: string };
export const put = <K extends TableName>(table: K, rows: Bare<K>[]) => {
  const at = stamp();
  set((s) => {
    const t = { ...s.t[table] } as Record<ID, any>, dirty = { ...s.dirty };
    for (const r of rows) { t[r.id] = { ...r, updatedAt: at }; dirty[table + ':' + r.id] = at; }
    return { t: { ...s.t, [table]: t }, dirty: s.mode === 'account' ? dirty : {} };
  });
  afterChange.forEach((f) => f());
};
export const patch = <K extends TableName>(table: K, id: ID, p: Partial<Tables[K]>) => { const r = state.t[table][id]; if (r) put(table, [{ ...r, ...p } as any]); };
export const remove = <K extends TableName>(table: K, ids: ID[]) => put(table, ids.map((id) => state.t[table][id]).filter(Boolean).map((r) => ({ ...r, deleted: true }) as any));
export const rows = <K extends TableName>(s: State, table: K): Tables[K][] => (Object.values(s.t[table]) as Tables[K][]).filter((r) => !r.deleted);

export const people = (s: State) => rows(s, 'people').sort((a, b) => a.order - b.order);
export const adults = (s: State) => people(s).filter((p) => p.kind === 'adult');
export const pets = (s: State) => people(s).filter((p) => p.kind === 'pet');
export const kids = (s: State) => people(s).filter((p) => p.kind === 'child');
/** Everyone a plan can be for, children first. */
export const everybody = (s: State): ID[] => [...kids(s), ...pets(s), ...adults(s)].map((p) => p.id);
export const occ = (s: State, from: string, to: string) => expand(rows(s, 'events'), from, to);
export const label = (s: State, id: Who) => (id === 'all' ? 'Everyone' : id === 'car' ? 'Carpool' : s.t.people[id]?.label || s.t.people[id]?.name || '');
/** "Leo", "Leo and Mia" or "Everyone". */
export const forName = (s: State, e: For) => (e.kid === 'all' ? 'Everyone' : list(forIds(e).map((x) => first(s, x)).filter(Boolean)));
/** The ones being taken, in the middle of a sentence. */
export const takenName = (s: State, e: For) => { const t = going(e, people(s)).taken; return t.length ? list(t.map((p) => p.name)) : e.kid === 'all' ? 'everyone' : forName(s, e) || 'them'; };
export const first = (s: State, id: Who) => (id === 'all' ? 'Everyone' : id === 'car' ? 'Carpool' : s.t.people[id]?.name || '');
/** An older child using their own sign-in. The server holds them to the same limits. */
export const isKid = (s: State) => s.mode === 'account' && s.t.people[s.me]?.kind === 'child';
export const mail = (s: State) => (!isKid(s) && BRAND.forwarding && s.mailName ? `${s.mailName}@${BRAND.mailDomain}` : '');
export const starsOf = (s: State, p: Person) => rows(s, 'chore_done').filter((d) => d.personId === p.id).length - (p.starsSpent || 0);

export const log = (t: string, d: string) => {
  const s = state, at = stamp(); if (!s.me) return;
  put('activity', [{ id: uid(), personId: s.me, t, d, at } as Activity]);
};

// ------------------------------------------------------------------ clearing and deleting
/** Takes things out of this person's own view. Everyone else still sees them. */
const hide = (ids: ID[], t: string) => {
  const s = state, was = s.hidden, all = [...Object.values(s.t.activity), ...Object.values(s.t.messages), ...s.dms] as { id: ID; deleted?: boolean }[], here = new Set(all.filter((x) => !x.deleted).map((x) => x.id));
  set({ hidden: [...new Set([...was.filter((x) => here.has(x)), ...ids])] }); say(t, () => set({ hidden: was }));
};
/** What's changed, newest first, without what this person has cleared. */
export const news = (s: State): Activity[] => { const gone = new Set(s.hidden); return rows(s, 'activity').filter((a) => !gone.has(a.id)).sort((a, b) => b.at.localeCompare(a.at)); };
export const clearNews = (id?: ID) => hide(id ? [id] : news(state).map((a) => a.id), id ? 'Cleared from your list' : 'Your list is clear');
export const chatOn = (s: State, eventId: ID, day: string): Message[] => { const gone = new Set(s.hidden); return rows(s, 'messages').filter((m) => m.eventId === eventId && m.day === day && !gone.has(m.id)).sort((a, b) => a.at.localeCompare(b.at)); };
/** Your own message goes for everyone. Someone else's only goes from your view. */
export const dropMessage = (m: Message) => { if (m.personId !== state.me) { hide([m.id], 'Hidden on this device'); return; } remove('messages', [m.id]); say('Deleted for everyone', () => put('messages', [m])); };
export const dropPrivate = (m: Private) => {
  if (!m.mine) { hide([m.id], 'Hidden on this device'); return; }
  const mark = (del?: string) => set((s) => ({ dms: s.dms.map((x) => (x.mine && x.id === m.id ? { ...x, del } : x)) }));
  mark(stamp()); say('Deleted for both of you', () => { mark(); afterChange.forEach((f) => f()); }); setTimeout(() => afterChange.forEach((f) => f()), UNDO + 500);
};
// ------------------------------------------------------------------ events
/** Saves a change to one date, or to every date of a repeating event. */
export const changeOcc = (o: Occ, p: Override, every = false) => {
  const e = state.t.events[o.id]; if (!e) return;
  if (e.repeat === 'none' || every) {
    const { done, skip: _s, ...rest } = p;
    const next: CalEvent = { ...e, ...rest, needs: done ? e.needs.map((n) => ({ ...n, on: done.includes(n.t) })) : e.needs };
    if (rest.date && e.endDate) next.endDate = plus(rest.date, diff(e.date, e.endDate));
    put('events', [next]);
  } else put('events', [{ ...e, overrides: { ...e.overrides, [o.day]: { ...e.overrides?.[o.day], ...p } } }]);
};
export const setDriver = (o: Occ, leg: 'who' | 'back', who: Who) => {
  const s = state, kid = takenName(s, o);
  // Whoever takes a child usually brings them back too, so an empty return follows along.
  const p: Override = leg === 'who' && !o.back && who !== 'car' ? { who, back: who } : { [leg]: who };
  const before = s.t.events[o.id];
  changeOcc(o, p);
  // Once someone is taking them, nobody else needs to answer.
  if (who) remove('asks', rows(s, 'asks').filter((a) => a.state === 'open' && a.eventId === o.id && a.day === o.day && p[a.leg]).map((a) => a.id));
  if (who) log(`${first(s, who)} is ${leg === 'who' ? 'taking' : 'collecting'} ${kid}`, `${o.title}, ${dayShort(o.date)}${o.start ? ' at ' + clock(leg === 'who' ? o.start : o.end || o.start) : ''}`);
  say(who ? `${label(s, who)} is ${leg === 'who' ? 'taking' : 'collecting'} ${kid}${o.start ? ' at ' + clock(leg === 'who' ? o.start : o.end || o.start) : ''}` : 'Nobody yet', () => put('events', [before]));
};
// ------------------------------------------------------------------ private messages
const chatId = (p: Person) => p.userId || p.id;
/** Grown-ups who can get a private message: everyone else who has joined. */
export const chatters = (s: State) => (isKid(s) ? [] : askable(s));
export const chatWith = (s: State, p: Person) => s.dms.filter((m) => m.other === chatId(p) && !m.del && !s.hidden.includes(m.id)).sort((a, b) => Number(b.sent) - Number(a.sent) || a.at.localeCompare(b.at));
export const unreadFrom = (s: State, p: Person) => chatWith(s, p).filter((m) => !m.mine && m.at > (s.dmSeen[m.other] || '')).length;
export const unread = (s: State) => chatters(s).reduce((n, p) => n + unreadFrom(s, p), 0);
export const seeChat = (p: Person) => { const at = chatWith(state, p).filter((m) => !m.mine).at(-1)?.at; if (at && at > (state.dmSeen[chatId(p)] || '')) set((s) => ({ dmSeen: { ...s.dmSeen, [chatId(p)]: at } })); };
export const sendPrivate = (p: Person, t: string) => { set((s) => ({ dms: [...s.dms, { id: uid(), other: chatId(p), mine: true, t, at: stamp(), sent: s.mode === 'sample' }] })); afterChange.forEach((f) => f()); };
// ------------------------------------------------------------------ "Can you take them?"
/** Grown-ups who would get the question: everyone else who has joined. */
export const askable = (s: State) => adults(s).filter((p) => p.id !== s.me && (s.mode === 'sample' || (s.mode === 'account' && !!p.userId)));
/** The latest question to each person about one way of a lift. */
export const asksFor = (s: State, o: Occ, leg: Ask['leg']) => rows(s, 'asks').filter((a) => a.eventId === o.id && a.day === o.day && a.leg === leg).sort((a, b) => b.at.localeCompare(a.at));
/** Questions waiting for me, with the event each is about. */
export const asksForMe = (s: State, today: string): { a: Ask; o: Occ }[] => {
  const mine = rows(s, 'asks').filter((a) => a.to === s.me && a.state === 'open'); if (!mine.length) return [];
  const list = occ(s, today, plus(today, 60));
  return mine.flatMap((a) => { const o = list.find((e) => e.id === a.eventId && e.day === a.day); return o && o.date >= today && !o[a.leg] ? [{ a, o }] : []; }).sort((x, y) => (x.o.date + x.o.start).localeCompare(y.o.date + y.o.start));
};
export const askLine = (s: State, a: Ask, o: Occ) => `Can you ${a.leg === 'who' ? 'take' : 'collect'} ${takenName(s, o)}?`;
export const askLift = (o: Occ, leg: Ask['leg'], to: ID) => {
  const s = state, old = asksFor(s, o, leg).filter((a) => a.to === to);
  if (old.some((a) => a.state === 'open')) { say(`${label(s, to)} hasn’t answered yet`); return; }
  // A new question each time, so asking again sends a new alert.
  remove('asks', old.map((a) => a.id));
  const id = uid(); put('asks', [{ id, eventId: o.id, day: o.day, leg, from: s.me, to, state: 'open', at: stamp() }]);
  say(`Asked ${label(s, to)}`, () => remove('asks', [id]));
};
export const answerAsk = (id: ID, yes: boolean) => {
  const s = state, a = s.t.asks[id]; if (!a || a.deleted || a.state !== 'open' || a.to !== s.me) return;
  const o = asksForMe(s, live.today).find((x) => x.a.id === id)?.o; if (!o) return;
  patch('asks', id, { state: yes ? 'yes' : 'no' });
  if (yes) { setDriver(o, a.leg, s.me); return; }
  log(`${first(s, s.me)} can’t ${a.leg === 'who' ? 'take' : 'collect'} ${takenName(s, o)}`, `${o.title}, ${dayShort(o.date)}${o.start ? ' at ' + clock(a.leg === 'who' ? o.start : o.end || o.start) : ''}`);
  say(`We’ll let ${label(s, a.from)} know`, () => patch('asks', id, { state: 'open' }));
};
export const tickNeed = (o: Occ, t: string) => changeOcc(o, { done: o.needs.filter((n) => (n.t === t ? !n.on : n.on)).map((n) => n.t) });
export const deleteOcc = (o: Occ, every: boolean) => {
  const before = state.t.events[o.id];
  if (o.repeat === 'none' || every) remove('events', [o.id]); else changeOcc(o, { skip: true });
  log(`${first(state, state.me)} removed ${o.title}`, every && o.repeat !== 'none' ? 'Every date' : dayShort(o.date));
  say('Event removed', () => put('events', [before]));
};

// ------------------------------------------------------------------ inbox
export const addItems = (items: InboxItem[]) => set((s) => ({ inbox: [...items, ...s.inbox] }));
export const patchItem = (id: ID, p: Partial<InboxItem>) => set((s) => ({ inbox: s.inbox.map((i) => (i.id === id ? { ...i, ...p } : i)) }));
export const ready = (i: InboxItem) => !!i.title.trim() && !!i.date && (i.allDay || (!!i.start && !!i.end && i.end > i.start));
/** Files wait until undo is no longer offered. */
const dropLater = (i: InboxItem) => { if (i.image) setTimeout(() => { if (!state.inbox.some((x) => x.image === i.image)) dropFile(i.image!); }, 9000); };

export const approve = (id: ID) => {
  const s = state, i = s.inbox.find((x) => x.id === id);
  if (!i || !ready(i)) return false;
  const closed = /\b(inset|half-term|holiday)\b/i.test(i.title);
  if (i.cancelled) {
    const hit = matchCancelled(s, i);
    if (hit) {
      const before = s.t.events[hit.id];
      if (hit.repeat === 'none') remove('events', [hit.id]); else changeOcc(hit, { skip: true });
      set((x) => ({ inbox: x.inbox.filter((y) => y.id !== id) })); dropLater(i);
      log(`${hit.title} is cancelled`, dayShort(hit.date));
      say(`${hit.title} removed`, () => { put('events', [before]); set((x) => ({ inbox: [i, ...x.inbox] })); });
      return true;
    }
  }
  const who = noDriver(i, people(s)) ? '' : i.who;
  const ev: Bare<'events'> = {
    id: uid(), title: i.title.trim(), date: i.date, endDate: i.endDate && i.endDate > i.date ? i.endDate : undefined, start: i.allDay ? '' : i.start, end: i.allDay ? '' : i.end,
    place: i.place.trim(), kid: i.kid, also: i.kid !== 'all' && i.also?.length ? i.also : undefined, who, back: who, icon: i.icon, needs: i.needs, repeat: i.repeat, closed: closed || undefined, src: i.src.split(',')[0],
  };
  const group = i.src.includes(',') ? i.src.split(',').slice(1).join(',').trim().toLowerCase() : '';
  set((x) => ({ inbox: x.inbox.filter((y) => y.id !== id), hints: group && !i.also?.length && [...kids(s), ...pets(s)].some((p) => p.id === i.kid) ? { ...x.hints, [group]: i.kid } : x.hints }));
  put('events', [ev]); dropLater(i);
  log(`${first(s, s.me)} added ${ev.title}`, dayShort(ev.date) + (ev.start ? ' at ' + clock(ev.start) : ''));
  say(`Added for ${dayShort(ev.date)}`, () => { remove('events', [ev.id]); set((x) => ({ inbox: [i, ...x.inbox] })); });
  return true;
};
export const discard = (id: ID) => {
  const i = state.inbox.find((x) => x.id === id); if (!i) return;
  set((s) => ({ inbox: s.inbox.filter((x) => x.id !== id) })); dropLater(i);
  say('Discarded', () => set((s) => ({ inbox: [i, ...s.inbox] })));
};
/** The plan a "no training this Thursday" message is about. */
export const matchCancelled = (s: State, i: InboxItem): Occ | undefined => {
  if (!i.date) return undefined;
  const w = (t: string) => t.toLowerCase().match(/[a-z]{4,}/g) || [], mine = w(i.title);
  return occ(s, i.date, i.date).find((o) => overlap(o, i) && w(o.title).some((x) => mine.some((y) => x.slice(0, 5) === y.slice(0, 5))));
};

// ------------------------------------------------------------------ today
export const packFor = (s: State, today: string, hour: number) => {
  // From mid-afternoon tomorrow matters more than today.
  const day = hour >= 15 ? plus(today, 1) : today;
  const list = onDay(occ(s, today, plus(today, 1)), day).filter((e) => e.needs.length);
  return { day, title: hour >= 15 ? 'Pack tonight' : 'Pack for today', items: list.flatMap((e) => e.needs.map((n) => ({ o: e, n }))) };
};
export const isSchoolDay = (s: State, d: string) => !['Saturday', 'Sunday'].includes(dayName(d)) && !closedDays(rows(s, 'events')).has(d);
