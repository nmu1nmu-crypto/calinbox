-- A public folder that holds only the logo shown in account emails. Nobody can upload to it from the app.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('brand', 'brand', true, 200000, array['image/png']) on conflict (id) do nothing;
