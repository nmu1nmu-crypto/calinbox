/** Runs the real migration in a real Postgres (inside the test) and tries to break into other families. */
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { beforeAll, describe, expect, it } from 'vitest';

const db = new PGlite({ extensions: { pgcrypto } });
const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b', C = '00000000-0000-0000-0000-00000000000c', K = '00000000-0000-0000-0000-00000000000d', D = '00000000-0000-0000-0000-00000000000e';
let famA = '', famB = '';
/** Runs one statement as a signed-in person, the way Supabase does. */
const as = async (user: string | null, sql: string, args: unknown[] = []): Promise<any[]> => db.transaction(async (t) => {
  await t.exec(`set local role ${user ? 'authenticated' : 'anon'}; set local request.jwt.claims = '${JSON.stringify({ sub: user })}'`);
  return (await t.query(sql, args)).rows as any[];
});
const put = (u: string, fam: string, kind: string, id: string, data: object, at = 'now()', deleted = false) =>
  as(u, `insert into rows (family_id, kind, id, data, updated_at, deleted) values ($1,$2,$3,$4,${at},$5) on conflict (family_id, kind, id) do update set data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted returning id`, [fam, kind, id, JSON.stringify(data), deleted]);

beforeAll(async () => {
  await db.exec(`create schema extensions; create schema auth; create role anon; create role authenticated; create role service_role bypassrls;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims', true)::json->>'sub', '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;
    insert into auth.users values ('${A}'), ('${B}'), ('${C}'), ('${K}'), ('${D}');`);
  await db.exec(readFileSync('supabase/migrations/20261227150000_init.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261228090000_message_alerts.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261229140000_children_lifts_plans.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261231090000_plans_for_several.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261231100000_private_messages.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261231150000_delete_messages.sql', 'utf8'));
  famA = (await as(A, 'select * from create_family()'))[0].id; famB = (await as(B, 'select * from create_family()'))[0].id;
  await put(A, famA, 'people', 'mark', { name: 'Mark', kind: 'adult', label: 'Dad', color: '#86B8FF', userId: A, photo: 'x/mark.jpg' });
  await put(A, famA, 'people', 'sarah', { name: 'Sarah', kind: 'adult', label: 'Mum', color: '#FF9C86' });
  await put(A, famA, 'people', 'leo', { name: 'Leo', kind: 'child', label: '', color: '#FFCF4A' });
  await put(A, famA, 'events', 'swim', { title: 'Swimming', date: '2099-01-13', start: '16:30', end: '17:30', place: 'Leisure Centre', kid: 'leo', also: ['mark'], who: '', repeat: 'none', needs: [{ t: 'Towel', on: false }], src: 'WhatsApp, U10', overrides: { '2099-01-13': { place: 'Secret pool', who: 'mark' } } });
  await db.query(`insert into mail (family_id, subject, body) values ($1, 'Newsletter', 'text')`, [famA]);
}, 60000);

describe('another family', () => {
  it.each(['families', 'members', 'rows', 'mail', 'sitter_links', 'devices'])('cannot read %s', async (t) => { const r = await as(B, `select * from ${t}`); expect(JSON.stringify(r)).not.toContain(famA); });
  it('cannot read invites at all', async () => { await expect(as(A, 'select * from invites')).rejects.toThrow(/permission denied/); });
  it('cannot add rows', async () => { await expect(put(B, famA, 'events', 'bad', {})).rejects.toThrow(/row-level security/); });
  it('cannot change or delete rows', async () => { await as(B, `update rows set data = '{}' where family_id = $1`, [famA]); expect((await as(A, `select data->>'title' t from rows where id = 'swim'`))[0].t).toBe('Swimming'); await expect(as(B, 'delete from rows')).rejects.toThrow(/permission denied/); });
  it('cannot move its rows into this one', async () => { await put(B, famB, 'events', 'x', { title: 'x' }); await expect(as(B, `update rows set family_id = $1 where id = 'x'`, [famA])).rejects.toThrow(/row-level security/); });
  it('can use the same ids without touching ours', async () => { await put(B, famB, 'events', 'swim', { title: 'Theirs' }); expect((await as(A, `select data->>'title' t from rows where id = 'swim'`)).map((x) => x.t)).toEqual(['Swimming']); });
  it('cannot delete our mail', async () => { await as(B, 'delete from mail'); expect(await as(A, 'select * from mail')).toHaveLength(1); });
  it('cannot add itself as a member', async () => { await expect(as(B, `insert into members values ($1, $2)`, [famA, B])).rejects.toThrow(/permission denied/); });
  it('cannot register a phone for our alerts', async () => { await expect(as(B, `insert into devices (token, user_id, family_id) values ('t', $1, $2)`, [B, famA])).rejects.toThrow(/row-level security/); });
});
describe('someone not signed in', () => {
  it.each(['families', 'members', 'invites', 'rows', 'mail', 'sitter_links', 'devices'])('cannot read %s', async (t) => { await expect(as(null, `select * from ${t}`)).rejects.toThrow(/permission denied/); });
  it.each(['create_family()', "create_invite('sarah')", "join_family('X')", 'create_sitter_link(1,true,true)', 'delete_my_account()'])('cannot run %s', async (f) => { await expect(as(null, `select ${f}`)).rejects.toThrow(/permission denied/); });
});
describe('invites', () => {
  it('lets the other parent in once, as the right person', async () => {
    const code = (await as(A, `select create_invite('sarah') c`))[0].c; expect(code).toMatch(/^[A-Z2-9]{10}$/);
    await expect(as(C, `select join_family('WRONGCODE2')`)).rejects.toThrow(/not found/);
    const typed = code.slice(0, 5).toLowerCase() + ' ' + code.slice(5);
    expect((await as(C, 'select join_family($1) j', [typed]))[0].j).toEqual({ family_id: famA, person_id: 'sarah' });
    expect((await as(C, `select data->>'userId' u from rows where id = 'sarah'`))[0].u).toBe(C);
    await expect(as(B, 'select join_family($1)', [code])).rejects.toThrow();
  });
  it('needs a grown-up to say a child is old enough', async () => { for (const p of ['leo', 'sarah', 'nobody']) await expect(as(A, 'select create_invite($1)', [p])).rejects.toThrow(/cannot be invited/); });
});
describe('an older child', () => {
  it('joins as a child once a grown-up says they are old enough', async () => {
    const code = (await as(A, `select create_invite('leo', true) c`))[0].c;
    expect((await as(K, 'select join_family($1) j', [code]))[0].j.person_id).toBe('leo');
    expect((await as(K, 'select role from members where user_id = $1', [K]))[0].role).toBe('child');
  });
  it('sees the plan, adds to it, chats and ticks chores', async () => {
    expect((await as(K, `select data->>'title' t from rows where id = 'swim'`))[0].t).toBe('Swimming');
    for (const k of ['events', 'messages', 'shopping', 'chore_done', 'asks']) await put(K, famA, k, 'kid-' + k, { t: 'x' });
  });
  it('cannot change people or chores', async () => {
    for (const k of ['people', 'chores']) await expect(put(K, famA, k, 'kid-' + k, { t: 'x' })).rejects.toThrow(/row-level security/);
    await as(K, `update rows set data = '{}' where kind = 'people'`); expect((await as(A, `select data->>'name' n from rows where id = 'leo'`))[0].n).toBe('Leo');
    await expect(as(K, `update members set role = 'adult'`)).rejects.toThrow(/permission denied/);
  });
  it('cannot invite, make sitter links, end a sign-in or read forwarded email', async () => {
    await put(A, famA, 'people', 'gran', { name: 'Gran', kind: 'adult' });
    await expect(as(K, `select create_invite('gran')`)).rejects.toThrow(/grown-up/); await expect(as(K, 'select create_sitter_link(1, true, true)')).rejects.toThrow(/no family/);
    await expect(as(K, `select end_child_sign_in('leo')`)).rejects.toThrow(/grown-up/); expect(await as(K, 'select * from mail')).toHaveLength(0); await as(K, 'delete from mail'); expect(await as(A, 'select * from mail')).toHaveLength(1);
  });
  it('cannot send, get or read a private message', async () => {
    await as(A, `insert into private_messages (id, family_id, recipient, body) values ('present', $1, $2, 'Hide the bike')`, [famA, C]);
    await expect(as(K, `insert into private_messages (id, family_id, recipient, body) values ('k', $1, $2, 'Hi')`, [famA, A])).rejects.toThrow(/row-level security/);
    await expect(as(A, `insert into private_messages (id, family_id, recipient, body) values ('k', $1, $2, 'Hi')`, [famA, K])).rejects.toThrow(/row-level security/);
    expect(await as(K, 'select * from private_messages')).toHaveLength(0);
  });
  it('a grown-up can end the sign-in, but not another grown-up’s, and another family can’t', async () => {
    await expect(as(A, `select end_child_sign_in('sarah')`)).rejects.toThrow(/no sign-in/); await expect(as(B, `select end_child_sign_in('leo')`)).rejects.toThrow(/no sign-in/);
    await as(A, `select end_child_sign_in('leo')`); expect((await db.query('select 1 from auth.users where id = $1', [K])).rows).toHaveLength(0);
    expect((await as(A, `select data d from rows where id = 'leo'`))[0].d).toMatchObject({ name: 'Leo' }); expect(await as(K, 'select * from rows')).toHaveLength(0);
    await db.query('insert into auth.users values ($1)', [K]);
  });
});
describe('private messages', () => {
  const say = (u: string, id: string, to: string, fam = famA) => as(u, `insert into private_messages (id, family_id, recipient, body) values ($1, $2, $3, 'Text of ' || $1)`, [id, fam, to]);
  const ids = async (u: string) => (await as(u, 'select id from private_messages order by seq')).map((x) => x.id);
  const claim = async (id: string, who: string) => (await db.query<{ t: string | null }>('select public.claim_private($1, $2) t', [id, who])).rows[0].t;
  it('are seen by the two people and nobody else, in the family or outside it', async () => {
    const code = (await as(A, `select create_invite('gran') c`))[0].c; await as(D, 'select join_family($1)', [code]);
    await say(A, 'p1', C); await say(C, 'p2', A);
    expect(await ids(A)).toEqual(['present', 'p1', 'p2']); expect(await ids(C)).toEqual(['present', 'p1', 'p2']); expect(await ids(D)).toEqual([]); expect(await ids(B)).toEqual([]);
    await expect(as(null, 'select * from private_messages')).rejects.toThrow(/permission denied/);
    expect(JSON.stringify(await as(D, 'select * from rows'))).not.toContain('Text of');
  });
  it('cannot go to another family, to yourself, or in someone else’s name', async () => {
    await expect(say(B, 'x1', A)).rejects.toThrow(/row-level security/); await expect(say(B, 'x1', A, famB)).rejects.toThrow(/row-level security/); await expect(say(A, 'x1', B)).rejects.toThrow(/row-level security/); await expect(say(A, 'x1', A)).rejects.toThrow();
    await expect(as(D, `insert into private_messages (id, family_id, recipient, body, sender) values ('x', $1, $2, 'Hi', $3)`, [famA, C, A])).rejects.toThrow(/permission denied/);
  });
  it('cannot be changed or removed, and take the server’s time', async () => {
    await expect(as(A, `update private_messages set body = 'Other'`)).rejects.toThrow(/permission denied/); await expect(as(C, 'delete from private_messages')).rejects.toThrow(/permission denied/);
    await expect(as(A, `insert into private_messages (id, family_id, recipient, body, at) values ('old', $1, $2, 'Hi', '2020-01-01')`, [famA, C])).rejects.toThrow(/permission denied/);
  });
  it('alert only the person they are for, once, and only when the sender asks', async () => {
    for (const u of [B, C, D]) expect(await claim('p1', u)).toBeNull();
    expect(await claim('p1', A)).toBe(C); expect(await claim('p1', A)).toBeNull(); await say(A, 'p3', C); expect(await claim('p3', A)).toBeNull(); expect(await claim('p2', C)).toBe(A);
    await expect(as(A, `select claim_private('p3', $1)`, [A])).rejects.toThrow(/permission denied/);
  });
  it('can be deleted by the sender only, which leaves nothing to read', async () => {
    const see = async (u: string) => (await as(u, `select body, deleted, seq from private_messages where id = 'p4'`))[0]; await say(A, 'p4', C); const was = Number((await see(C)).seq);
    for (const u of [C, B, D]) { await as(u, `select delete_private('p4')`); expect(await see(C)).toMatchObject({ body: 'Text of p4', deleted: false }); }
    await expect(as(null, `select delete_private('p4')`)).rejects.toThrow(/permission denied/);
    await as(A, `select delete_private('p4')`); for (const u of [A, C]) expect(await see(u)).toMatchObject({ body: '', deleted: true }); expect(Number((await see(C)).seq)).toBeGreaterThan(was);
    expect(await claim('p4', A)).toBeNull(); await as(A, `select delete_private('p4')`); await expect(say(A, 'p4', C)).rejects.toThrow(/duplicate/);
    await expect(as(A, `insert into private_messages (id, family_id, recipient, body) values ('p5', $1, $2, '')`, [famA, C])).rejects.toThrow(/check/);
  });
  it('go when either person’s account goes', async () => {
    await say(D, 'g1', A); await as(D, 'select delete_my_account()'); expect(await ids(A)).not.toContain('g1'); await expect(say(A, 'g2', D)).rejects.toThrow();
  });
});
describe('lift requests', () => {
  const claim = async (ask: string, who: string) => (await db.query<{ t: string | null }>('select public.claim_ask($1, $2) t', [ask, who])).rows[0].t;
  it('tells the person asked once, then the person who asked once', async () => {
    await put(A, famA, 'asks', 'q', { from: 'mark', to: 'sarah', state: 'open' });
    expect(await claim('q', C)).toBeNull(); expect(await claim('q', B)).toBeNull(); expect(await claim('q', A)).toBe(C); expect(await claim('q', A)).toBeNull();
    await put(C, famA, 'asks', 'q', { from: 'mark', to: 'sarah', state: 'yes' });
    expect(await claim('q', C)).toBe(A); expect(await claim('q', C)).toBeNull();
  });
  it('stays quiet when nobody has joined as that person', async () => { await put(A, famA, 'asks', 'q2', { from: 'mark', to: 'gran', state: 'open' }); expect(await claim('q2', A)).toBeNull(); });
  it('can only be claimed by the server', async () => { await expect(as(A, `select claim_ask('q', '${A}')`)).rejects.toThrow(/permission denied/); await expect(as(A, 'select * from ask_alerts')).rejects.toThrow(/permission denied/); });
});
describe('paid plans', () => {
  it('can be seen by the family and changed only by the server', async () => {
    await expect(as(A, `select set_paid('${famA}', now())`)).rejects.toThrow(/permission denied/); await expect(as(A, 'update families set paid_until = now()')).rejects.toThrow(/permission denied/);
    await db.query(`select public.set_paid($1, '2099-01-01')`, [famA]); expect(new Date((await as(A, 'select paid_until p from families'))[0].p).getUTCFullYear()).toBe(2099);
  });
});
describe('swapping changes', () => {
  it('keeps the latest change, whichever arrives first', async () => {
    await put(A, famA, 'events', 'e1', { v: 'new' }, "'2026-01-01 12:00Z'::timestamptz"); await put(C, famA, 'events', 'e1', { v: 'old' }, "'2026-01-01 11:00Z'::timestamptz");
    expect((await as(A, `select data->>'v' v from rows where id = 'e1'`))[0].v).toBe('new');
  });
  it('does not let a fast clock win for ever', async () => { await put(A, famA, 'events', 'e2', { v: 1 }, "'2090-01-01'::timestamptz"); expect((await as(A, `select updated_at < now() + interval '2 minutes' ok from rows where id = 'e2'`))[0].ok).toBe(true); });
  it('empties a deleted row', async () => { await put(A, famA, 'events', 'e3', { title: 'Private' }); await put(A, famA, 'events', 'e3', { title: 'Private' }, 'now()', true); expect((await as(A, `select data from rows where id = 'e3'`))[0].data).toEqual({}); });
  it('numbers changes in order', async () => { const s = async () => Number((await as(A, 'select max(seq) s from rows'))[0].s); const a = await s(); await put(A, famA, 'shopping', 'm', { t: 'Milk' }); expect(await s()).toBeGreaterThan(a); });
  it('refuses huge rows and unknown kinds', async () => { await expect(put(A, famA, 'photos', 'x', {})).rejects.toThrow(/check/); await expect(put(A, famA, 'events', 'x', { t: Array.from({ length: 9000 }, () => Math.random()).join() })).rejects.toThrow(/check/); });
});
describe('sitter links', () => {
  it('show initials, times and what to bring, and nothing private', async () => {
    const tok = (await as(A, 'select create_sitter_link(24, true, false) t'))[0].t;
    const p = (await as(null, 'select sitter_plan($1) p', [tok]))[0].p, s = JSON.stringify(p);
    expect(p.events.find((e: any) => e.id === 'swim')).toMatchObject({ title: 'Swimming', kid: 'leo', also: ['mark'], place: '', needs: [{ t: 'Towel' }] });
    for (const x of ['Leisure Centre', 'Secret pool', 'Mark', 'Leo"', 'jpg', 'WhatsApp', famA, A]) expect(s).not.toContain(x);
  });
  it('last 7 days at most', async () => { await expect(as(A, 'select create_sitter_link(200, true, true)')).rejects.toThrow(/7 days/); });
  it('stop when they expire, are turned off, or are wrong', async () => {
    const tok = (await as(A, 'select create_sitter_link(1, true, true) t'))[0].t;
    await db.exec(`update sitter_links set expires_at = now() - interval '1 minute'`); expect((await as(null, 'select sitter_plan($1) p', [tok]))[0].p).toBeNull();
    const t2 = (await as(A, 'select create_sitter_link(1, true, true) t'))[0].t; await as(C, 'delete from sitter_links'); expect((await as(null, 'select sitter_plan($1) p', [t2]))[0].p).toBeNull();
    expect((await as(null, `select sitter_plan('') p`))[0].p).toBeNull();
  });
});
describe('clean-up and leaving', () => {
  it('drops mail after 7 days', async () => { await db.query(`insert into mail (family_id, received_at) values ($1, now() - interval '8 days')`, [famA]); await db.exec('select private.tidy_up()'); expect(await as(A, 'select * from mail')).toHaveLength(1); });
  it('one parent leaving keeps the family, the last one removes everything', async () => {
    await as(C, 'select delete_my_account()'); expect((await as(A, `select data ? 'userId' u from rows where id = 'sarah'`))[0].u).toBe(false);
    await as(K, 'select join_family($1)', [(await as(A, `select create_invite('leo', true) c`))[0].c]);
    await as(A, 'select delete_my_account()');
    expect((await db.query('select 1 from auth.users where id = $1', [K])).rows).toHaveLength(0); // no child is left behind
    for (const t of ['rows', 'mail', 'members', 'sitter_links', 'invites']) expect((await db.query(`select 1 from ${t} where family_id = $1`, [famA])).rows).toHaveLength(0);
    expect((await db.query('select 1 from families where id = $1', [famA])).rows).toHaveLength(0); expect((await db.query('select 1 from auth.users where id = $1', [A])).rows).toHaveLength(0);
    expect((await db.query('select 1 from rows where family_id = $1', [famB])).rows.length).toBeGreaterThan(0);
  });
});

describe('message alerts', () => {
  const claim = async (who: string) => (await db.query<{ claim_message: boolean }>('select public.claim_message($1)', [who])).rows[0].claim_message;
  it('sends one for a burst from one person, and never holds back someone else', async () => {
    const [a, other] = (await db.query<{ user_id: string }>('select user_id from public.members limit 2')).rows.map((r) => r.user_id);
    expect([await claim(a), await claim(a)]).toEqual([true, false]);
    if (other) expect(await claim(other)).toBe(true);
  });
  it('can only be claimed by the server', async () => { await expect(as(A, `select public.claim_message('${A}')`)).rejects.toThrow(/permission denied/); });
});
