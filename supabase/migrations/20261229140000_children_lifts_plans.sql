-- Older children with their own sign-in, "Can you take them?" requests, and paid plans.

-- ------------------------------------------------------------------ older children
-- A child can use the plan, but can't change who is in the family, chores, invites, sitter links or forwarded email.
alter table public.members add column role text not null default 'adult' check (role in ('adult', 'child'));
alter table public.invites add column role text not null default 'adult' check (role in ('adult', 'child'));
create function private.is_adult() returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.members where user_id = (select auth.uid()) and role = 'adult') $$;
revoke all on function private.is_adult() from public, anon;
grant execute on function private.is_adult() to authenticated;

drop policy "add to own family" on public.rows;
drop policy "change own family" on public.rows;
create policy "add to own family" on public.rows for insert to authenticated with check (family_id = (select private.my_family()) and (kind not in ('people', 'chores') or (select private.is_adult())));
create policy "change own family" on public.rows for update to authenticated using (family_id = (select private.my_family()) and (kind not in ('people', 'chores') or (select private.is_adult()))) with check (family_id = (select private.my_family()) and (kind not in ('people', 'chores') or (select private.is_adult())));
drop policy "read own family" on public.mail;
drop policy "clear own family" on public.mail;
create policy "read own family" on public.mail for select to authenticated using (family_id = (select private.my_family()) and (select private.is_adult()));
create policy "clear own family" on public.mail for delete to authenticated using (family_id = (select private.my_family()) and (select private.is_adult()));
drop policy "read own family" on public.sitter_links;
drop policy "end own family" on public.sitter_links;
create policy "read own family" on public.sitter_links for select to authenticated using (family_id = (select private.my_family()) and (select private.is_adult()));
create policy "end own family" on public.sitter_links for delete to authenticated using (family_id = (select private.my_family()) and (select private.is_adult()));

do $$ begin
  -- Files attached to forwarded email. The test database has no file storage.
  if to_regclass('storage.objects') is not null then
    execute 'drop policy "own family mail: collect" on storage.objects'; execute 'drop policy "own family mail: remove" on storage.objects';
    execute 'create policy "own family mail: collect" on storage.objects for select to authenticated using (bucket_id = ''mail'' and (storage.foldername(name))[1] = (select private.my_family())::text and (select private.is_adult()))';
    execute 'create policy "own family mail: remove" on storage.objects for delete to authenticated using (bucket_id = ''mail'' and (storage.foldername(name))[1] = (select private.my_family())::text and (select private.is_adult()))';
  end if;
end $$;

-- `old_enough` is the grown-up saying the child is 13 or over. We keep the answer only as the role, never an age.
drop function public.create_invite(text);
create function public.create_invite(person text, old_enough boolean default false) returns text language plpgsql security definer set search_path = '' as $$
declare fam uuid := private.my_family(); code text := ''; a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea := extensions.gen_random_bytes(10); k text;
begin
  if fam is null or not private.is_adult() then raise exception 'only a grown-up can invite' using errcode = '42501'; end if;
  select r.data->>'kind' into k from public.rows r where r.family_id = fam and r.kind = 'people' and r.id = person and not r.deleted and coalesce(r.data->>'userId', '') = '';
  if k is null or not (k = 'adult' or (k = 'child' and coalesce(old_enough, false))) then raise exception 'that person cannot be invited' using errcode = '22023'; end if;
  for i in 0..9 loop code := code || substr(a, 1 + get_byte(b, i) % 32, 1); end loop;
  delete from public.invites i where i.family_id = fam and (i.person_id = person or i.expires_at < now());
  insert into public.invites (code_hash, family_id, person_id, created_by, role) values (encode(extensions.digest(code, 'sha256'), 'hex'), fam, person, auth.uid(), k);
  return code;
end $$;

create or replace function public.join_family(code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare i public.invites; u uuid := auth.uid();
begin
  if u is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if exists (select 1 from public.members where user_id = u) then raise exception 'already in a family' using errcode = '23505'; end if;
  delete from public.invites where code_hash = encode(extensions.digest(upper(regexp_replace(code, '[^A-Za-z0-9]', '', 'g')), 'sha256'), 'hex') and expires_at > now() returning * into i;
  if i.family_id is null then raise exception 'invite not found or expired' using errcode = 'P0002'; end if;
  insert into public.members (family_id, user_id, role) values (i.family_id, u, i.role);
  update public.rows set data = data || jsonb_build_object('userId', u), updated_at = now() where family_id = i.family_id and kind = 'people' and id = i.person_id;
  return jsonb_build_object('family_id', i.family_id, 'person_id', i.person_id);
end $$;

create or replace function public.create_sitter_link(hours integer, needs boolean, places boolean) returns text language plpgsql security definer set search_path = '' as $$
declare fam uuid := private.my_family(); token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if fam is null or not private.is_adult() then raise exception 'no family' using errcode = '42501'; end if;
  if hours is null or hours < 1 or hours > 168 then raise exception 'a link lasts 7 days at most' using errcode = '22023'; end if;
  insert into public.sitter_links (token_hash, family_id, show_needs, show_places, expires_at)
  values (encode(extensions.digest(token, 'sha256'), 'hex'), fam, coalesce(needs, true), coalesce(places, false), now() + make_interval(hours => hours));
  return token;
end $$;

-- A grown-up can end a child's sign-in. The child's email address goes with it; their place in the plan stays.
create function public.end_child_sign_in(person text) returns void language plpgsql security definer set search_path = '' as $$
declare fam uuid := private.my_family(); u uuid;
begin
  if fam is null or not private.is_adult() then raise exception 'only a grown-up can do this' using errcode = '42501'; end if;
  select m.user_id into u from public.rows r join public.members m on m.family_id = fam and m.role = 'child' and m.user_id::text = r.data->>'userId'
    where r.family_id = fam and r.kind = 'people' and r.id = person;
  if u is null then raise exception 'that person has no sign-in' using errcode = '22023'; end if;
  delete from auth.users where id = u;
  update public.rows set data = data - 'userId', updated_at = now() where family_id = fam and kind = 'people' and id = person;
end $$;

-- The last grown-up out takes the plan with them, and any children's sign-ins, so no child is left with an account nobody looks after.
create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); fam uuid := private.my_family();
begin
  if u is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if fam is not null then
    perform 1 from public.families where id = fam for update;
    delete from public.members where user_id = u;
    if not exists (select 1 from public.members where family_id = fam and role = 'adult') then
      delete from auth.users where id in (select m.user_id from public.members m where m.family_id = fam);
      delete from public.families where id = fam;
    else update public.rows set data = data - 'userId' - 'photo', updated_at = now() where family_id = fam and kind = 'people' and data->>'userId' = u::text; end if;
  end if;
  delete from auth.users where id = u;
end $$;

-- ------------------------------------------------------------------ "Can you take them?"
alter table public.rows drop constraint rows_kind_check;
alter table public.rows add constraint rows_kind_check check (kind in ('people','events','messages','shopping','meals','chores','chore_done','activity','asks'));
alter table public.devices add column want_asks boolean not null default true;
-- Remembers which requests have already sent an alert, so each question and each answer sends one.
create table public.ask_alerts (
  family_id uuid not null references public.families on delete cascade,
  ask text not null,
  state text not null,
  at timestamptz not null default now(),
  primary key (family_id, ask, state)
);
alter table public.ask_alerts enable row level security;
revoke all on public.ask_alerts from anon, authenticated;

-- Who should be told about a request, or nobody. A question goes to the person asked, and an answer goes back to the person who asked.
create function public.claim_ask(ask text, who uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare fam uuid; r jsonb; s text; me text; them text; target uuid;
begin
  select m.family_id into fam from public.members m where m.user_id = who;
  select x.data into r from public.rows x where x.family_id = fam and x.kind = 'asks' and x.id = ask and not x.deleted;
  if r is null then return null; end if;
  s := r->>'state';
  if s = 'open' then me := r->>'from'; them := r->>'to'; elsif s in ('yes', 'no') then me := r->>'to'; them := r->>'from'; else return null; end if;
  if not exists (select 1 from public.rows p where p.family_id = fam and p.kind = 'people' and p.id = me and p.data->>'userId' = who::text) then return null; end if;
  select m.user_id into target from public.rows p join public.members m on m.family_id = fam and m.user_id::text = p.data->>'userId' where p.family_id = fam and p.kind = 'people' and p.id = them and not p.deleted;
  if target is null or target = who then return null; end if;
  if (select count(*) from public.ask_alerts a where a.family_id = fam and a.at > now() - interval '1 hour') >= 30 then return null; end if;
  insert into public.ask_alerts (family_id, ask, state) values (fam, ask, s) on conflict do nothing;
  if not found then return null; end if;
  return target;
end $$;

-- ------------------------------------------------------------------ paid plans
-- One plan covers the whole family. Only the server's "purchases" function writes this, after checking with the shop.
alter table public.families add column paid_until timestamptz;
create function public.set_paid(fam uuid, until timestamptz) returns void language sql security definer set search_path = '' as $$ update public.families set paid_until = until where id = fam $$;

create or replace function private.tidy_up() returns void language sql security definer set search_path = '' as $$
  delete from public.mail where received_at < now() - interval '7 days';
  delete from public.sitter_links where expires_at < now();
  delete from public.invites where expires_at < now();
  delete from public.rows where kind in ('activity', 'asks') and updated_at < now() - interval '30 days';
  delete from public.rows where deleted and updated_at < now() - interval '180 days';
  delete from public.ask_alerts where at < now() - interval '30 days';
$$;

revoke all on function public.create_invite(text, boolean), public.end_child_sign_in(text), public.claim_ask(text, uuid), public.set_paid(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.create_invite(text, boolean), public.end_child_sign_in(text) to authenticated;
grant execute on function public.claim_ask(text, uuid), public.set_paid(uuid, timestamptz) to service_role;
