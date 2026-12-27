// Runs every night after the database tidy-up and deletes files that no waiting email uses any more.
// It takes no input and can only remove leftovers, so it is safe for anyone to call.
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
Deno.serve(async () => {
  const { data, error } = await db.rpc('stale_files');
  if (error) return new Response('later', { status: 500 });
  if (data?.length) await db.storage.from('mail').remove(data);
  return new Response('ok');
});
