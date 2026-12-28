// Tells the rest of the family that the plan changed or a message arrived. The alert never says what changed, what was written, or for whom.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { push } from '../_shared/push.ts';

const url = Deno.env.get('SUPABASE_URL')!, db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const keys = { key: Deno.env.get('APNS_KEY') || '', id: Deno.env.get('APNS_KEY_ID') || '', team: Deno.env.get('APNS_TEAM_ID') || '' };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /i, '');
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return new Response('no', { status: 401, headers: cors });
  const { data: me } = await db.from('members').select('family_id').eq('user_id', user.id).maybeSingle();
  if (!me) return new Response('ok', { headers: cors });
  const { what } = await req.json().catch(() => ({ what: '' })), message = what === 'message';
  // Several edits in a row send one alert, not one each.
  const { data: first } = message ? await db.rpc('claim_message', { who: user.id }) : await db.rpc('claim_alert', { fam: me.family_id });
  if (!first) return new Response('ok', { headers: cors });
  // Everyone who has joined the family, on every phone they use, apart from whoever made the change.
  const { data: phones } = await db.from('devices').select('token').eq('family_id', me.family_id).eq(message ? 'want_messages' : 'want_changes', true).neq('user_id', user.id);
  const gone = await push((phones || []).map((p) => p.token), message ? { title: 'New message from your family', body: 'Open to read it.', url: '/today' } : { title: 'The family plan changed', body: 'Open to see what’s new.', url: '/today' }, keys);
  if (gone.length) await db.from('devices').delete().in('token', gone);
  return new Response('ok', { headers: cors });
});
