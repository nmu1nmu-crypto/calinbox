/** Accounts and the shared copy of the plan. The app works without this; it only adds sharing and backup. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import type { Row, TableName } from '../core/types';
import { pushToken } from '../platform/alerts';
import { saveBytes, wipe } from '../platform/files';
import { vault } from '../platform/session';
import { UNDO, afterChange, flush, fresh, get, getLive, isKid, patch, put, rows, set, setLive, type State } from './store';
import { readShared } from './read';
import { BRAND } from '../brand';
import { SERVER } from '../server';

const URL_ = SERVER.url, KEY = SERVER.key;
export const hasServer = !!URL_ && !!KEY;
export const signIn = { apple: process.env.EXPO_PUBLIC_APPLE_SIGN_IN === '1' && Platform.OS === 'ios', google: process.env.EXPO_PUBLIC_GOOGLE_SIGN_IN === '1' };
export const db: SupabaseClient | null = hasServer ? createClient(URL_, KEY, { auth: { storage: vault as any, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }) : null;

const friendly = (m: string) => (/expired|invalid|token/i.test(m) ? 'That code isn’t right or has run out. Ask for a new one.' : /rate|seconds|many/i.test(m) ? 'Please wait a minute before asking for another code.' : /network|fetch/i.test(m) ? 'No connection. Try again when you’re online.' : 'Something went wrong. Please try again.');
export const sendCode = async (email: string) => { const { error } = await db!.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } }); return error ? friendly(error.message) : ''; };
export const checkCode = async (email: string, token: string) => { const { error } = await db!.auth.verifyOtp({ email: email.trim(), token: token.replace(/\D/g, ''), type: 'email' }); return error ? friendly(error.message) : ''; };
export const withIdToken = async (provider: 'apple' | 'google', token: string, nonce?: string) => { const { error } = await db!.auth.signInWithIdToken({ provider, token, nonce }); return error ? friendly(error.message) : ''; };
const userId = async () => (await db?.auth.getSession())?.data.session?.user.id || '';

/** After signing in: open the family this person already has, if any. */
export const openFamily = async (): Promise<boolean> => {
  const u = await userId(); if (!u) return false;
  const { data } = await db!.from('families').select('id, mail_name, paid_until').maybeSingle();
  if (!data) return false;
  if (get().familyId !== data.id) set({ ...fresh(), mode: 'account', familyId: data.id, mailName: data.mail_name });
  set({ paidUntil: data.paid_until || '' });
  await sync();
  const me = rows(get(), 'people').find((p) => p.userId === u);
  set({ me: me?.id || get().me, onboarded: !!me && get().settings.ai !== null }); return !!me;
};
/** Moves the plan on this phone into a new shared family. */
export const startFamily = async (): Promise<string> => {
  const u = await userId(); if (!u) return 'Please sign in first.';
  const { data, error } = await db!.rpc('create_family').single<{ id: string; mail_name: string }>();
  if (error || !data) return friendly(error?.message || '');
  const s = get(), dirty: State['dirty'] = {};
  for (const [k, t] of Object.entries(s.t)) for (const r of Object.values(t) as Row[]) if (!r.deleted) dirty[`${k}:${r.id}`] = r.updatedAt;
  set({ mode: 'account', familyId: data.id, mailName: data.mail_name, dirty });
  patch('people', s.me, { userId: u }); await sync(); return '';
};
/** `oldEnough` is a grown-up saying that a child is 13 or over. */
export const invite = async (person: string, oldEnough = false): Promise<{ code?: string; error?: string }> => { await sync(); const { data, error } = await db!.rpc('create_invite', { person, old_enough: oldEnough }); return error ? { error: friendly(error.message) } : { code: data as string }; };
export const join = async (code: string): Promise<string> => { const { error } = await db!.rpc('join_family', { code }); if (error) return /already/.test(error.message) ? 'You’re already in a family. Delete that account first.' : 'That invite isn’t right or has run out. Ask for a new one.'; await openFamily(); return ''; };
/** Takes away a child's own sign-in. Their place in the plan stays. */
export const endChildSignIn = async (person: string): Promise<string> => { const { error } = await db!.rpc('end_child_sign_in', { person }); if (error) return friendly(error.message); await sync(); return ''; };
export const sitterLink = async (hours: number, needs: boolean, places: boolean): Promise<{ url?: string; error?: string }> => {
  await sync(); const { data, error } = await db!.rpc('create_sitter_link', { hours, needs, places });
  if (error) return { error: friendly(error.message) };
  const url = `${process.env.EXPO_PUBLIC_WEB_URL || BRAND.site}/s/${data}`; set({ sitter: { url, expires: new Date(Date.now() + hours * 36e5).toISOString() } }); return { url };
};
export const endSitterLinks = async () => { const { error } = await db!.from('sitter_links').delete().eq('family_id', get().familyId); if (!error) set({ sitter: null }); return !error; };
export const sitterPlan = async (token: string) => { const { data } = await db!.rpc('sitter_plan', { token }); return data as any; };

/** Deletes the account, or just clears this phone when there isn't one. */
export const deleteEverything = async (): Promise<string> => {
  if (get().mode === 'account' && db) { const { error } = await db.rpc('delete_my_account'); if (error) return friendly(error.message); await db.auth.signOut({ scope: 'local' }).catch(() => {}); }
  stop(); wipe(); set(fresh()); await flush(); return '';
};
export const signOut = async () => {
  await sync();
  // This phone stops getting the family's alerts, and the next person to sign in on it can have their own.
  const token = await pushToken(); if (token && db) await db.from('devices').delete().eq('token', token);
  await db?.auth.signOut({ scope: 'local' }); stop(); wipe(); set(fresh()); await flush();
};

// ------------------------------------------------------------------ swapping changes
let busy = false, again = false;
/** Set by the screens, which know where to go when this phone's place in the family has ended. */
let ended: () => void = () => {};
export const onEnded = (f: () => void) => { ended = f; };
let looked = 0;
/** Checks now and then that this person is still in the family, and picks up the paid plan. */
const stillIn = async (): Promise<boolean> => {
  if (Date.now() - looked < 60_000) return true;
  const { data: { session }, error: lost } = await db!.auth.getSession(); if (lost) return true;
  // A child whose sign-in was ended loses it here too. A grown-up who is signed out keeps their unsent changes.
  if (!session) { if (!isKid(get())) return true; }
  else {
    const { data, error } = await db!.from('families').select('id, paid_until').maybeSingle(); if (error) return true;
    if (data) { looked = Date.now(); if ((data.paid_until || '') !== get().paidUntil) set({ paidUntil: data.paid_until || '' }); return true; }
  }
  await db!.auth.signOut({ scope: 'local' }).catch(() => {}); stop(); wipe(); set(fresh()); await flush(); ended(); return false;
};
export const sync = async (): Promise<void> => {
  const s0 = get(); if (!db || s0.mode !== 'account' || !s0.familyId) return;
  if (busy) { again = true; return; }
  busy = true;
  try {
    if (!(await stillIn())) return;
    // The server refuses these from a child, and one refusal would hold back everything else.
    if (isKid(get())) set((s) => ({ dirty: Object.fromEntries(Object.entries(s.dirty).filter(([k]) => !/^(people|chores):/.test(k))) }));
    const sent = Object.entries(get().dirty), asks: { id: string; state: string }[] = []; let shared = false, wrote = false;
    for (let i = 0; i < sent.length; i += 100) {
      const part = sent.slice(i, i + 100).map(([k, at]) => { const c = k.indexOf(':'); return { kind: k.slice(0, c) as TableName, id: k.slice(c + 1), at, k }; });
      const body = part.flatMap(({ kind, id, at }) => { const r = get().t[kind][id] as Row | undefined; if (!r) return []; const { updatedAt: _u, deleted, id: _i, ...data } = r as any; return [{ family_id: s0.familyId, kind, id, data: deleted ? {} : data, updated_at: at, deleted: !!deleted }]; });
      if (body.length) { const { error } = await db.from('rows').upsert(body, { onConflict: 'family_id,kind,id' }); if (error) throw error; }
      shared ||= part.some((x) => x.kind === 'events'); wrote ||= part.some((x) => x.kind === 'messages' && !get().t.messages[x.id]?.deleted);
      asks.push(...part.flatMap((x) => { const a = x.kind === 'asks' ? get().t.asks[x.id] : undefined; return a && !a.deleted ? [{ id: a.id, state: a.state }] : []; }));
      set((s) => { const d = { ...s.dirty }; for (const { k, at } of part) if (d[k] === at) delete d[k]; return { dirty: d }; });
    }
    for (;;) {
      const { data, error } = await db.from('rows').select('kind, id, data, updated_at, deleted, seq').gt('seq', get().cursor).order('seq').limit(500);
      if (error) throw error;
      if (!data.length) break;
      set((s) => {
        const t = { ...s.t } as any;
        for (const r of data) { if (s.dirty[`${r.kind}:${r.id}`]) continue; if (!t[r.kind]) continue; t[r.kind] = { ...t[r.kind], [r.id]: { ...(r.data as object), id: r.id, updatedAt: r.updated_at, ...(r.deleted ? { deleted: true } : {}) } }; }
        return { t, cursor: Number(data[data.length - 1].seq) };
      });
      if (data.length < 500) break;
    }
    await swapPrivate(s0.familyId);
    for (const what of [shared && 'changed', wrote && 'message']) if (what) void db.functions.invoke('notify', { body: { what } }).catch(() => {});
    if (asks.length) void db.functions.invoke('notify', { body: { what: 'ask', asks } }).catch(() => {});
    setLive({ syncing: 'on' });
    void collectMail();
  } catch { setLive({ syncing: 'offline' }); } finally { busy = false; if (again) { again = false; void sync(); } }
};

/** Sends and collects this person's own private messages. A problem here never holds back the plan. */
const swapPrivate = async (family_id: string) => {
  const u = await userId(); if (!db || !u || isKid(get())) return;
  const mark = (id: string, p: { sent?: boolean; failed?: boolean }) => set((s) => ({ dms: s.dms.map((m) => (m.id === id && m.mine ? { ...m, ...p } : m)) })), done: string[] = [];
  try {
    for (const m of get().dms.filter((x) => x.mine && !x.sent && !x.failed && !x.del)) {
      const { error } = await db.from('private_messages').insert({ id: m.id, family_id, recipient: m.other, body: m.t });
      // Already there: it arrived last time, but the answer was lost.
      if (!error || error.code === '23505') { mark(m.id, { sent: true }); done.push(m.id); }
      // The other person has left, or can't be messaged.
      else if (/^(42501|23)/.test(error.code || '')) mark(m.id, { failed: true });
      else throw error;
    }
    for (;;) {
      const { data, error } = await db.from('private_messages').select('id, sender, recipient, body, at, seq, deleted').gt('seq', get().dmCursor).order('seq').limit(500);
      if (error) throw error;
      if (!data.length) break;
      set((s) => {
        const del = new Map(s.dms.filter((m) => m.mine && m.del).map((m) => [m.id, m.del])), has = new Set(data.map((r) => r.id + (r.sender === u)));
        // A deleted one arrives as an empty marker, which only takes it away here.
        const got = data.filter((r) => !r.deleted).map((r) => ({ id: r.id, mine: r.sender === u, other: r.sender === u ? r.recipient : r.sender, t: r.body, at: r.at, sent: true, ...(r.sender === u && del.has(r.id) ? { del: del.get(r.id) } : {}) }));
        return { dms: [...s.dms.filter((m) => !has.has(m.id + m.mine)), ...got], dmCursor: Number(data[data.length - 1].seq) };
      });
      if (data.length < 500) break;
    }
    for (const m of get().dms.filter((x) => x.mine && x.del && Date.now() - Date.parse(x.del) >= UNDO)) {
      const { error } = await db.rpc('delete_private', { message: m.id }); if (error) throw error;
      set((s) => ({ dms: s.dms.filter((x) => !(x.mine && x.id === m.id)) }));
    }
    // Someone who left took their messages with them.
    const here = new Set(rows(get(), 'people').map((p) => p.userId)); if (get().dms.some((m) => !here.has(m.other))) set((s) => ({ dms: s.dms.filter((m) => here.has(m.other)) }));
  } catch { /* sent and collected next time */ }
  if (done.length) void db.functions.invoke('notify', { body: { what: 'private', messages: done } }).catch(() => {});
};

let collecting = false;
/** Takes forwarded emails off the server, then reads them here. The first parent's phone to ask gets each one. */
const collectMail = async () => {
  if (!db || collecting || !get().settings.ai || isKid(get())) return; collecting = true;
  try {
    const { data: waiting } = await db.from('mail').select('id').order('received_at').limit(10);
    for (const { id } of waiting || []) {
      const { data: m } = await db.from('mail').delete().eq('id', id).select().maybeSingle(); if (!m) continue;
      const from = String(m.sender).replace(/<.*>/, '').replace(/"/g, '').trim(), files = (m.files || []) as { path: string; type: string }[];
      if (`${m.body}`.trim() || m.subject) await readShared({ text: `Subject: ${m.subject}\n\n${m.body}`, src: 'Email', from });
      for (const f of files) {
        const { data: blob } = await db.storage.from('mail').download(f.path); await db.storage.from('mail').remove([f.path]); if (!blob) continue;
        const pdf = /pdf/.test(f.type), uri = await saveBytes(pdf ? 'pdf' : 'jpg', new Uint8Array(await blob.arrayBuffer())); if (uri) await readShared({ [pdf ? 'pdf' : 'image']: uri, src: 'Email attachment', from });
      }
    }
  } catch { /* next time */ } finally { collecting = false; }
};

let onOpened = () => {};
export const whenOpened = (f: () => void) => { onOpened = f; };
let channel: ReturnType<SupabaseClient['channel']> | null = null, wait: ReturnType<typeof setTimeout> | undefined;
const soon = () => { clearTimeout(wait); wait = setTimeout(() => void sync(), 600); };
export const stop = () => { if (channel && db) void db.removeChannel(channel); channel = null; clearTimeout(wait); afterChange.delete(soon); };
export const start = async () => {
  if (!db) return;
  // Someone who signed in and then set up a new family: the plan moves into the account once they've finished, or next time they're online.
  if (get().mode === 'phone' && get().onboarded && get().me && (await userId())) await startFamily().catch(() => '');
  // Signed in, but still in the sample family or halfway through setting up, when the family was made on another device: open the real one.
  if (get().mode !== 'account' && !(get().mode === 'phone' && get().onboarded) && (await userId())) { const was = get().mode; await openFamily().catch(() => false); if (get().mode !== was) onOpened(); }
  const s = get(); if (s.mode !== 'account') return;
  const me = await userId();
  stop(); afterChange.add(soon);
  channel = db.channel('family').on('postgres_changes', { event: '*', schema: 'public', table: 'rows', filter: `family_id=eq.${s.familyId}` }, soon).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mail', filter: `family_id=eq.${s.familyId}` }, soon).on('postgres_changes', { event: '*', schema: 'public', table: 'private_messages', filter: `recipient=eq.${me}` }, soon)
    // Changes made while the live connection was still opening, or dropped for a moment, aren't announced, so look again once it is ready.
    .on('system', {}, soon).subscribe((status) => { if (status === 'SUBSCRIBED') soon(); });
  await sync();
  await registerPhone();
};
/** Sends one alert to this device only, so its owner can see that alerts arrive. */
export const testAlert = async (): Promise<string> => {
  const token = await pushToken(); if (!token || !db || get().mode !== 'account') return 'This device isn’t set up for alerts yet.';
  await registerPhone();
  const { data, error } = await db.functions.invoke('notify', { body: { what: 'test', token } });
  return error || data !== 'sent' ? 'The alert couldn’t be sent. Please try again.' : '';
};
/** Tells the server how to reach this phone, and which alerts it wants. */
export const registerPhone = async () => {
  const s = get(); if (!db || s.mode !== 'account') return;
  const token = await pushToken(), u = await userId();
  if (token && u) { const { error } = await db.from('devices').upsert({ token, user_id: u, family_id: s.familyId, want_changes: s.settings.alerts.changes, want_messages: s.settings.alerts.messages, want_asks: s.settings.alerts.asks, want_new: s.settings.alerts.fresh }); if (error) console.warn('Alerts not registered', error.message); }
};
/** Asks the server to look at the shop again, straight after buying. */
export const checkPaid = async () => { if (!db || get().mode !== 'account') return; await db.functions.invoke('purchases', { body: {} }).catch(() => {}); looked = 0; await sync(); };
/** Everything we hold, in a file the parent can keep. */
export const exportAll = () => { const s = get(); return JSON.stringify({ app: BRAND.name, savedOn: getLive().today, family: s.t, privateMessages: s.dms.filter((m) => !m.del).map((m) => ({ with: rows(s, 'people').find((p) => p.userId === m.other || p.id === m.other)?.name || '', fromMe: m.mine, text: m.t, at: m.at })), waitingToCheck: s.inbox.map(({ image: _i, ...x }) => x), settings: s.settings }, null, 2); };
export { put };
