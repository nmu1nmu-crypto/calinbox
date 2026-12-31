/** Sending and collecting private messages, against a stand-in for the server. */
import { beforeEach, expect, it, vi } from 'vitest';
const server = vi.hoisted(() => ({ me: 'u1', rows: [] as any[], sent: [] as any[], alerts: [] as any[], deleted: [] as any[], refuse: '' as string, lost: false, offline: false }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { setItem: async () => {}, getItem: async () => null } }));
vi.mock('react-native', () => ({ Easing: { bezier: () => 0 }, Platform: { OS: 'ios', select: (x: any) => x.ios ?? x.default } }));
vi.mock('expo', () => ({ requireOptionalNativeModule: () => null }));
vi.mock('../src/platform/alerts', () => ({ pushToken: async () => '' }));
vi.mock('../src/platform/files', () => ({ saveBytes: async () => '', wipe: () => {}, keep: async (x: string) => x }));
vi.mock('../src/platform/session', () => ({ vault: {} }));
vi.mock('../src/platform/reader', () => ({ aiStatus: async () => 'none' }));
vi.mock('../src/server', () => ({ SERVER: { url: 'http://x', key: 'k' } }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({
  auth: { getSession: async () => ({ data: { session: { user: { id: server.me } } }, error: null }) },
  functions: { invoke: async (_: string, { body }: any) => { server.alerts.push(body); return {}; } },
  rpc: async (n: string, { message }: any) => {
    if (server.offline) return { error: { message: 'fetch' } };
    server.deleted.push([n, message]); server.rows.filter((r) => r.id === message && r.sender === server.me).forEach((r) => Object.assign(r, { body: '', deleted: true, seq: 99 })); return { error: null };
  },
  from: (t: string) => {
    let from = 0; const q: any = {
      select: () => q, order: () => q, limit: () => q, gt: (_: string, n: number) => { from = n; return q; }, maybeSingle: async () => ({ data: { id: 'f', paid_until: null }, error: null }),
      insert: async (m: any) => {
        if (server.offline) return { error: { message: 'fetch' } }; if (server.refuse) return { error: { code: server.refuse } };
        if (server.rows.some((r) => r.id === m.id)) return { error: { code: '23505' } };
        server.sent.push(m); server.rows.push({ ...m, sender: server.me, at: '2027-01-12T10:00:00Z', seq: server.rows.length + 1 }); return server.lost ? { error: { message: 'fetch' } } : { error: null };
      },
      then: (ok: any) => ok({ data: t === 'private_messages' ? server.rows.filter((r) => r.seq > from) : [], error: null }),
    }; return q;
  },
}) }));
const { chatWith, dropPrivate, getLive, get, people, seeChat, sendPrivate, set, fresh, unread } = await import('../src/data/store'), { sync, exportAll } = await import('../src/data/remote');
const P = (id: string, name: string, userId?: string, kind = 'adult') => ({ id, name, userId, kind, label: '', color: '#fff', hair: 'short', skin: '', order: 0, updatedAt: '' }) as any;
beforeEach(() => { Object.assign(server, { rows: [], sent: [], alerts: [], deleted: [], refuse: '', lost: false, offline: false }); const f = fresh(); set({ ...f, mode: 'account', familyId: 'f', me: 'mark', t: { ...f.t, people: { mark: P('mark', 'Mark', 'u1'), sarah: P('sarah', 'Sarah', 'u2'), gran: P('gran', 'Gran') } } }); });
const sarah = () => people(get()).find((p) => p.id === 'sarah')!;

it('sends once, to one person, with one alert', async () => {
  sendPrivate(sarah(), 'Hello'); expect(chatWith(get(), sarah())[0].sent).toBe(false); await sync(); await sync();
  expect(server.sent).toEqual([{ id: expect.any(String), family_id: 'f', recipient: 'u2', body: 'Hello' }]); expect(chatWith(get(), sarah())).toMatchObject([{ t: 'Hello', mine: true, sent: true, at: '2027-01-12T10:00:00Z' }]);
  expect(server.alerts).toEqual([{ what: 'private', messages: [server.sent[0].id] }]); expect(JSON.stringify(get().dirty)).toBe('{}');
});
it('waits without a connection, then sends', async () => { server.offline = true; sendPrivate(sarah(), 'Later'); await sync(); expect(chatWith(get(), sarah())[0]).toMatchObject({ sent: false }); server.offline = false; await sync(); expect(chatWith(get(), sarah())[0].sent).toBe(true); });
it('does not send twice when the answer is lost', async () => { server.lost = true; sendPrivate(sarah(), 'Hi'); await sync(); server.lost = false; await sync(); expect(server.sent).toHaveLength(1); expect(chatWith(get(), sarah())).toHaveLength(1); });
it('says when the server refuses, and carries on', async () => { server.refuse = '42501'; sendPrivate(sarah(), 'Hi'); await sync(); expect(chatWith(get(), sarah())[0]).toMatchObject({ failed: true, sent: false }); server.refuse = ''; await sync(); expect(server.sent).toHaveLength(0); });
it('collects, counts what is new until it is opened, and saves it in the export', async () => {
  server.rows = [{ id: 'a', sender: 'u2', recipient: 'u1', body: 'Surprise', at: '2027-01-12T09:00:00Z', seq: 1 }]; await sync(); await sync();
  expect(chatWith(get(), sarah())).toHaveLength(1); expect(unread(get())).toBe(1); seeChat(sarah()); expect(unread(get())).toBe(0); expect(JSON.parse(exportAll()).privateMessages).toEqual([{ with: 'Sarah', fromMe: false, text: 'Surprise', at: '2027-01-12T09:00:00Z' }]);
});
it('forgets the messages of someone who has left', async () => { server.rows = [{ id: 'a', sender: 'u2', recipient: 'u1', body: 'x', at: '2027-01-12T09:00:00Z', seq: 1 }]; await sync(); set((s) => ({ t: { ...s.t, people: { ...s.t.people, sarah: P('sarah', 'Sarah') } } })); await sync(); expect(get().dms).toEqual([]); });

it('deletes a message you sent, once undo has passed, and not before', async () => {
  sendPrivate(sarah(), 'Oops'); await sync(); const [m] = chatWith(get(), sarah()); dropPrivate(m); expect(chatWith(get(), sarah())).toEqual([]); await sync(); expect(server.deleted).toEqual([]);
  getLive().undo!(); expect(chatWith(get(), sarah())).toHaveLength(1); await sync(); dropPrivate(m);
  const later = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 8000); server.offline = true; await sync(); expect(server.deleted).toEqual([]); server.offline = false; await sync(); await sync(); later.mockRestore();
  expect(server.deleted).toEqual([['delete_private', m.id]]); expect(get().dms).toEqual([]); expect(server.rows[0].body).toBe('');
});
it('never sends a message deleted before it went', async () => { server.offline = true; sendPrivate(sarah(), 'Oops'); await sync(); server.offline = false; dropPrivate(chatWith(get(), sarah())[0]); await sync(); expect(server.sent).toEqual([]); });
it('takes away a message the other person deleted, and only hides one of theirs', async () => {
  server.rows = [{ id: 'a', sender: 'u2', recipient: 'u1', body: 'x', at: '2027-01-12T09:00:00Z', seq: 1 }, { id: 'b', sender: 'u2', recipient: 'u1', body: 'y', at: '2027-01-12T09:01:00Z', seq: 2 }]; await sync();
  Object.assign(server.rows[0], { body: '', deleted: true, seq: 3 }); await sync(); expect(chatWith(get(), sarah()).map((m) => m.t)).toEqual(['y']);
  dropPrivate(chatWith(get(), sarah())[0]); expect(chatWith(get(), sarah())).toEqual([]); expect(unread(get())).toBe(0); await sync(); expect(server.deleted).toEqual([]);
});
