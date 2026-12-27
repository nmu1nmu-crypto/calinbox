-- Parts that need Supabase itself: files attached to forwarded email, live updates and the nightly clean-up.
-- Family photos are small squares kept inside the person's own row, so the same lock covers them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('mail', 'mail', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- Files live in a folder named after the family. Phones can collect and remove them, never add.
create policy "own family mail: collect" on storage.objects for select to authenticated using (bucket_id = 'mail' and (storage.foldername(name))[1] = (select private.my_family())::text);
create policy "own family mail: remove" on storage.objects for delete to authenticated using (bucket_id = 'mail' and (storage.foldername(name))[1] = (select private.my_family())::text);

alter publication supabase_realtime add table public.rows, public.mail;

-- Files whose email has been collected or cleared, or whose family has gone. The hour covers an email still arriving.
create function public.stale_files() returns setof text language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o where o.bucket_id = 'mail' and o.created_at < now() - interval '1 hour'
    and not exists (select 1 from public.mail m, jsonb_array_elements(m.files) f where f->>'path' = o.name) limit 500
$$;
revoke all on function public.stale_files() from public, anon, authenticated;
grant execute on function public.stale_files() to service_role;

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.schedule('calinbox-tidy-up', '17 3 * * *', 'select private.tidy_up()');
-- Then the files nobody needs any more, through the tidy-files function.
select cron.schedule('calinbox-tidy-files', '27 3 * * *', $$select net.http_post(url := 'https://pxtsfnlxsyizpqwdtolg.supabase.co/functions/v1/tidy-files', body := '{}'::jsonb)$$);
