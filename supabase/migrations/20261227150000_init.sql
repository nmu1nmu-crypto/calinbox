-- CalInbox shared data. Every row belongs to one family, and only its members can reach it.
-- What parents share (messages, screenshots, photos of letters) is read on the phone and never stored here.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public;

-- ------------------------------------------------------------------ families
create table public.families (
  id uuid primary key default gen_random_uuid(),
  mail_name text not null unique,             -- random, such as k7m2-plum. Never a person's name.
  created_at timestamptz not null default now()
);
create table public.members (
  family_id uuid not null references public.families on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);
create unique index members_one_family on public.members (user_id);
create table public.invites (
  code_hash text primary key,
  family_id uuid not null references public.families on delete cascade,
  person_id text not null,
  created_by uuid not null references auth.users on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days'
);
create index invites_family on public.invites (family_id);

-- Security definer, so a policy on members can use it without checking itself.
create function private.my_family() returns uuid language sql stable security definer set search_path = ''
as $$ select family_id from public.members where user_id = (select auth.uid()) $$;
grant usage on schema private to authenticated;
revoke all on function private.my_family() from public;
grant execute on function private.my_family() to authenticated;

-- ------------------------------------------------------------------ shared rows
-- One shape for every kind of row: the phone keeps its own copy and works offline, then swaps changes.
-- `seq` is a server counter, so a phone with a wrong clock can't miss anything.
create sequence private.row_seq;
create table public.rows (
  family_id uuid not null references public.families on delete cascade,
  kind text not null check (kind in ('people','events','messages','shopping','meals','chores','chore_done','activity')),
  id text not null check (length(id) between 1 and 80),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 32768),
  updated_at timestamptz not null,
  deleted boolean not null default false,
  seq bigint not null default 0,
  primary key (family_id, kind, id)
);
create index rows_changes on public.rows (family_id, seq);

create function private.stamp_row() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Families are counted one at a time, so a reader never sees a later number before an earlier one.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.family_id::text, 0));
  -- A clock running fast must not win for ever.
  new.updated_at := least(new.updated_at, pg_catalog.now() + interval '1 minute');
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then return null; end if;   -- latest change wins
  if new.deleted then new.data := '{}'::jsonb; end if;                                -- a deleted row keeps nothing
  new.seq := pg_catalog.nextval('private.row_seq');
  return new;
end $$;
create trigger rows_stamp before insert or update on public.rows for each row execute function private.stamp_row();

-- ------------------------------------------------------------------ forwarded email
-- Held only until a parent's phone collects it, or 7 days.
create table public.mail (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families on delete cascade,
  sender text not null default '',
  subject text not null default '',
  body text not null default '',
  files jsonb not null default '[]',
  received_at timestamptz not null default now()
);
create index mail_family on public.mail (family_id, received_at);

-- ------------------------------------------------------------------ sitter links
create table public.sitter_links (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  family_id uuid not null references public.families on delete cascade,
  show_needs boolean not null default true,
  show_places boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint sitter_max_week check (expires_at <= created_at + interval '7 days 1 hour')
);
create index sitter_family on public.sitter_links (family_id);

-- ------------------------------------------------------------------ push notifications
create table public.devices (
  token text primary key,
  user_id uuid not null references auth.users on delete cascade,
  family_id uuid not null references public.families on delete cascade,
  want_changes boolean not null default true,
  want_new boolean not null default true
);
create index devices_family on public.devices (family_id);
create index devices_user on public.devices (user_id);

-- ------------------------------------------------------------------ who can see what
alter table public.families enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.rows enable row level security;
alter table public.mail enable row level security;
alter table public.sitter_links enable row level security;
alter table public.devices enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.families, public.members to authenticated;
grant select, insert, update on public.rows to authenticated;
grant select, delete on public.mail, public.sitter_links to authenticated;
grant select, insert, update, delete on public.devices to authenticated;
-- The server's own functions (forwarded email, alerts) get only what they use.
grant select on public.families, public.members, public.devices, public.mail to service_role;
grant insert on public.mail to service_role;
grant delete on public.devices to service_role;
-- invites: no direct access at all, only through the functions below.

create policy "own family" on public.families for select to authenticated using (id = (select private.my_family()));
create policy "own family" on public.members for select to authenticated using (family_id = (select private.my_family()));
create policy "read own family" on public.rows for select to authenticated using (family_id = (select private.my_family()));
create policy "add to own family" on public.rows for insert to authenticated with check (family_id = (select private.my_family()));
create policy "change own family" on public.rows for update to authenticated using (family_id = (select private.my_family())) with check (family_id = (select private.my_family()));
create policy "read own family" on public.mail for select to authenticated using (family_id = (select private.my_family()));
create policy "clear own family" on public.mail for delete to authenticated using (family_id = (select private.my_family()));
create policy "read own family" on public.sitter_links for select to authenticated using (family_id = (select private.my_family()));
create policy "end own family" on public.sitter_links for delete to authenticated using (family_id = (select private.my_family()));
create policy "own phones" on public.devices for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and family_id = (select private.my_family()));

-- ------------------------------------------------------------------ actions
create function private.random_name() returns text language plpgsql volatile set search_path = '' as $$
declare a text := 'abcdefghjkmnpqrstuvwxyz23456789'; w text[] := array['plum','fern','moss','reed','kite','lark','wren','pine','sage','clay','dune','cove','mint','rust','teal','opal']; s text := ''; b bytea := extensions.gen_random_bytes(9);
begin
  for i in 0..7 loop s := s || substr(a, 1 + get_byte(b, i) % 31, 1); end loop;
  return s || '-' || w[1 + get_byte(b, 8) % 16];
end $$;

create function public.create_family() returns public.families language plpgsql security definer set search_path = '' as $$
declare f public.families; u uuid := auth.uid();
begin
  if u is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select fa.* into f from public.families fa join public.members m on m.family_id = fa.id where m.user_id = u;
  if found then return f; end if;
  insert into public.families (mail_name) values (private.random_name()) returning * into f;
  insert into public.members (family_id, user_id) values (f.id, u);
  return f;
end $$;

create function public.create_invite(person text) returns text language plpgsql security definer set search_path = '' as $$
declare fam uuid := private.my_family(); code text := ''; a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea := extensions.gen_random_bytes(10);
begin
  if fam is null then raise exception 'no family' using errcode = '42501'; end if;
  if not exists (select 1 from public.rows r where r.family_id = fam and r.kind = 'people' and r.id = person and not r.deleted and r.data->>'kind' = 'adult' and coalesce(r.data->>'userId', '') = '') then
    raise exception 'that person cannot be invited' using errcode = '22023';
  end if;
  for i in 0..9 loop code := code || substr(a, 1 + get_byte(b, i) % 32, 1); end loop;
  delete from public.invites i where i.family_id = fam and (i.person_id = person or i.expires_at < now());
  insert into public.invites (code_hash, family_id, person_id, created_by) values (encode(extensions.digest(code, 'sha256'), 'hex'), fam, person, auth.uid());
  return code;
end $$;

create function public.join_family(code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare i public.invites; u uuid := auth.uid();
begin
  if u is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if exists (select 1 from public.members where user_id = u) then raise exception 'already in a family' using errcode = '23505'; end if;
  delete from public.invites where code_hash = encode(extensions.digest(upper(regexp_replace(code, '[^A-Za-z0-9]', '', 'g')), 'sha256'), 'hex') and expires_at > now() returning * into i;
  if i.family_id is null then raise exception 'invite not found or expired' using errcode = 'P0002'; end if;
  insert into public.members (family_id, user_id) values (i.family_id, u);
  update public.rows set data = data || jsonb_build_object('userId', u), updated_at = now() where family_id = i.family_id and kind = 'people' and id = i.person_id;
  return jsonb_build_object('family_id', i.family_id, 'person_id', i.person_id);
end $$;

create function public.create_sitter_link(hours integer, needs boolean, places boolean) returns text language plpgsql security definer set search_path = '' as $$
declare fam uuid := private.my_family(); token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if fam is null then raise exception 'no family' using errcode = '42501'; end if;
  if hours is null or hours < 1 or hours > 168 then raise exception 'a link lasts 7 days at most' using errcode = '22023'; end if;
  insert into public.sitter_links (token_hash, family_id, show_needs, show_places, expires_at)
  values (encode(extensions.digest(token, 'sha256'), 'hex'), fam, coalesce(needs, true), coalesce(places, false), now() + make_interval(hours => hours));
  return token;
end $$;

-- What a sitter sees: titles, times and initials. No photos, names, chat, lists or email.
create function public.sitter_plan(token text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare l public.sitter_links;
begin
  select * into l from public.sitter_links s where s.token_hash = encode(extensions.digest(token, 'sha256'), 'hex') and s.expires_at > now();
  if l.family_id is null then return null; end if;
  return jsonb_build_object(
    'expires', l.expires_at,
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'initial', upper(left(r.data->>'name', 1)), 'color', r.data->>'color', 'kind', r.data->>'kind', 'label', r.data->>'label')) from public.rows r where r.family_id = l.family_id and r.kind = 'people' and not r.deleted), '[]'),
    'events', coalesce((select jsonb_agg(
        (jsonb_build_object('id', r.id) || (select coalesce(jsonb_object_agg(k.key, k.value), '{}') from jsonb_each(r.data) k where k.key in ('title','date','endDate','start','end','kid','who','back','icon','repeat','until','closed')))
        || jsonb_build_object('needs', case when l.show_needs then coalesce(r.data->'needs', '[]') else '[]' end, 'place', case when l.show_places then coalesce(r.data->>'place', '') else '' end)
        || jsonb_build_object('overrides', coalesce((select jsonb_object_agg(o.key, case when l.show_places then o.value else o.value - 'place' end) from jsonb_each(case when jsonb_typeof(r.data->'overrides') = 'object' then r.data->'overrides' else '{}' end) o), '{}'))
      ) from public.rows r where r.family_id = l.family_id and r.kind = 'events' and not r.deleted
        and (r.data->>'repeat' <> 'none' or coalesce(r.data->>'endDate', r.data->>'date') >= (current_date - 1)::text)), '[]'));
end $$;

-- One alert every 5 minutes at most. Only the server's own function can call this.
alter table public.families add column alerted_at timestamptz not null default 'epoch';
create function public.claim_alert(fam uuid) returns boolean language sql security definer set search_path = '' as $$
  with x as (update public.families set alerted_at = now() where id = fam and alerted_at < now() - interval '5 minutes' returning 1) select exists (select 1 from x) $$;

-- Deletes the account. The last parent out takes the family's data with them.
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); fam uuid := private.my_family();
begin
  if u is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if fam is not null then
    perform 1 from public.families where id = fam for update;
    delete from public.members where user_id = u;
    if not exists (select 1 from public.members where family_id = fam) then delete from public.families where id = fam;
    else update public.rows set data = data - 'userId' - 'photo', updated_at = now() where family_id = fam and kind = 'people' and data->>'userId' = u::text; end if;
  end if;
  delete from auth.users where id = u;
end $$;

-- Runs every night.
create function private.tidy_up() returns void language sql security definer set search_path = '' as $$
  delete from public.mail where received_at < now() - interval '7 days';
  delete from public.sitter_links where expires_at < now();
  delete from public.invites where expires_at < now();
  delete from public.rows where kind = 'activity' and updated_at < now() - interval '30 days';
  delete from public.rows where deleted and updated_at < now() - interval '180 days';
$$;

revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon;
grant execute on function public.create_family(), public.create_invite(text), public.join_family(text), public.create_sitter_link(integer, boolean, boolean), public.delete_my_account() to authenticated;
grant execute on function public.sitter_plan(text) to anon, authenticated;
grant execute on function public.claim_alert(uuid) to service_role;
