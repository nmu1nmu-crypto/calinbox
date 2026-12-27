-- Parts that need Supabase itself: files attached to forwarded email, live updates and the nightly clean-up.
-- Family photos are small squares kept inside the person's own row, so the same lock covers them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('mail', 'mail', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- Files live in a folder named after the family. Phones can collect and remove them, never add.
create policy "own family mail: collect" on storage.objects for select to authenticated using (bucket_id = 'mail' and (storage.foldername(name))[1] = (select private.my_family())::text);
create policy "own family mail: remove" on storage.objects for delete to authenticated using (bucket_id = 'mail' and (storage.foldername(name))[1] = (select private.my_family())::text);

alter publication supabase_realtime add table public.rows, public.mail;

create extension if not exists pg_cron;
select cron.schedule('calinbox-tidy-up', '17 3 * * *', 'select private.tidy_up()');
