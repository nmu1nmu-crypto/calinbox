-- Private messages between two grown-ups in a family. They live apart from the shared rows, so nobody else's phone is ever sent them.
create sequence private.message_seq;
create table public.private_messages (
  sender uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (length(id) between 1 and 80),
  family_id uuid not null references public.families on delete cascade,
  recipient uuid not null references auth.users on delete cascade,
  body text not null check (length(body) between 1 and 4000),
  at timestamptz not null default now(),
  seq bigint not null default 0,
  alerted boolean not null default false,
  primary key (sender, id),
  check (sender <> recipient)
);
create index private_messages_sent on public.private_messages (sender, seq);
create index private_messages_got on public.private_messages (recipient, seq);
create index private_messages_family on public.private_messages (family_id);

-- Both must be grown-ups in the same family, as things stand now.
create function private.can_message(who uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members a join public.members b on b.family_id = a.family_id
    where a.user_id = (select auth.uid()) and a.role = 'adult' and b.user_id = who and b.role = 'adult' and a.user_id <> b.user_id) $$;
revoke all on function private.can_message(uuid) from public, anon;
grant execute on function private.can_message(uuid) to authenticated;

create function private.stamp_message() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- One at a time in a family, so a phone never sees a later number before an earlier one.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.family_id::text, 1));
  new.at := pg_catalog.now(); new.alerted := false; new.seq := pg_catalog.nextval('private.message_seq');
  return new;
end $$;
create trigger private_messages_stamp before insert on public.private_messages for each row execute function private.stamp_message();

alter table public.private_messages enable row level security;
revoke all on public.private_messages from anon, authenticated;
grant select on public.private_messages to authenticated;
grant insert (id, family_id, recipient, body) on public.private_messages to authenticated;
create policy "read own messages" on public.private_messages for select to authenticated using ((sender = (select auth.uid()) or recipient = (select auth.uid())) and family_id = (select private.my_family()));
create policy "write own messages" on public.private_messages for insert to authenticated with check (sender = (select auth.uid()) and family_id = (select private.my_family()) and private.can_message(recipient));
-- Nobody can change a message once it is sent. It goes when either person's account does.

-- Who should be told about a message, or nobody. One alert for each message, and at most one every 20 seconds between the same two people.
create function public.claim_private(message text, who uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare m public.private_messages;
begin
  select * into m from public.private_messages x where x.sender = who and x.id = message and not x.alerted for update;
  if m.id is null then return null; end if;
  if not exists (select 1 from public.members b where b.user_id = m.recipient and b.family_id = m.family_id) then return null; end if;
  if exists (select 1 from public.private_messages x where x.sender = who and x.recipient = m.recipient and x.alerted and x.at > now() - interval '20 seconds') then return null; end if;
  update public.private_messages set alerted = true where sender = who and id = message;
  return m.recipient;
end $$;
revoke all on function public.claim_private(text, uuid) from public, anon, authenticated;
grant execute on function public.claim_private(text, uuid) to service_role;

do $$ begin
  -- Live updates follow the same rules as reading. The test database has none.
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then alter publication supabase_realtime add table public.private_messages; end if;
end $$;
