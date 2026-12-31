-- A person can delete a private message they sent. Its words go from here at once, and an empty marker stays so that both people's phones remove it too.
alter table public.private_messages add column deleted boolean not null default false;
alter table public.private_messages drop constraint private_messages_body_check;
alter table public.private_messages add constraint private_messages_body_check check (length(body) <= 4000 and (deleted or length(body) >= 1));

create function public.delete_private(message text) returns void language plpgsql security definer set search_path = '' as $$
declare fam uuid;
begin
  select x.family_id into fam from public.private_messages x where x.sender = auth.uid() and x.id = message and not x.deleted;
  if fam is null then return; end if;
  -- Same lock as sending, so a phone never sees a later number before an earlier one.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(fam::text, 1));
  update public.private_messages set deleted = true, body = '', seq = pg_catalog.nextval('private.message_seq') where sender = auth.uid() and id = message;
end $$;
revoke all on function public.delete_private(text) from public, anon;
grant execute on function public.delete_private(text) to authenticated;

-- As before, but nobody is told about a message that has already been deleted.
create or replace function public.claim_private(message text, who uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare m public.private_messages;
begin
  select * into m from public.private_messages x where x.sender = who and x.id = message and not x.alerted and not x.deleted for update;
  if m.id is null then return null; end if;
  if not exists (select 1 from public.members b where b.user_id = m.recipient and b.family_id = m.family_id) then return null; end if;
  if exists (select 1 from public.private_messages x where x.sender = who and x.recipient = m.recipient and x.alerted and x.at > now() - interval '20 seconds') then return null; end if;
  update public.private_messages set alerted = true where sender = who and id = message;
  return m.recipient;
end $$;
