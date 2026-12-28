-- Messages get their own alert, with their own switch.
alter table public.devices add column want_messages boolean not null default true;

-- One alert for each person's messages every 20 seconds, so a reply is never held back by the message it answers.
alter table public.members add column messaged_at timestamptz not null default 'epoch';
create function public.claim_message(who uuid) returns boolean language sql security definer set search_path = '' as $$
  with x as (update public.members set messaged_at = now() where user_id = who and messaged_at < now() - interval '20 seconds' returning 1) select exists (select 1 from x) $$;
revoke all on function public.claim_message(uuid) from public, anon, authenticated;
grant execute on function public.claim_message(uuid) to service_role;
