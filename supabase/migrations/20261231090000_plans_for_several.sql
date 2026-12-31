-- A plan can be for more than one person: "also" holds the ids of the others, so a sitter link shows their initials too.
create or replace function public.sitter_plan(token text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare l public.sitter_links;
begin
  select * into l from public.sitter_links s where s.token_hash = encode(extensions.digest(token, 'sha256'), 'hex') and s.expires_at > now();
  if l.family_id is null then return null; end if;
  return jsonb_build_object(
    'expires', l.expires_at,
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'initial', upper(left(r.data->>'name', 1)), 'color', r.data->>'color', 'kind', r.data->>'kind', 'label', r.data->>'label')) from public.rows r where r.family_id = l.family_id and r.kind = 'people' and not r.deleted), '[]'),
    'events', coalesce((select jsonb_agg(
        (jsonb_build_object('id', r.id) || (select coalesce(jsonb_object_agg(k.key, k.value), '{}') from jsonb_each(r.data) k where k.key in ('title','date','endDate','start','end','kid','also','who','back','icon','repeat','until','closed')))
        || jsonb_build_object('needs', case when l.show_needs then coalesce(r.data->'needs', '[]') else '[]' end, 'place', case when l.show_places then coalesce(r.data->>'place', '') else '' end)
        || jsonb_build_object('overrides', coalesce((select jsonb_object_agg(o.key, case when l.show_places then o.value else o.value - 'place' end) from jsonb_each(case when jsonb_typeof(r.data->'overrides') = 'object' then r.data->'overrides' else '{}' end) o), '{}'))
      ) from public.rows r where r.family_id = l.family_id and r.kind = 'events' and not r.deleted
        and (r.data->>'repeat' <> 'none' or coalesce(r.data->>'endDate', r.data->>'date') >= (current_date - 1)::text)), '[]'));
end $$;
