// Tells the rest of the family that the plan changed. The alert never says what changed, or for whom.
import { createClient } from 'npm:@supabase/supabase-js@2';

const url = Deno.env.get('SUPABASE_URL')!, db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /i, '');
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return new Response('no', { status: 401, headers: cors });
  const { data: me } = await db.from('members').select('family_id').eq('user_id', user.id).maybeSingle();
  if (!me) return new Response('ok', { headers: cors });
  // Several edits in a row send one alert, not one each.
  const { data: first } = await db.rpc('claim_alert', { fam: me.family_id });
  if (!first) return new Response('ok', { headers: cors });
  const { data: phones } = await db.from('devices').select('token').eq('family_id', me.family_id).eq('want_changes', true).neq('user_id', user.id);
  if (phones?.length) {
    const r = await fetch('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(phones.map((p) => ({ to: p.token, title: 'The family plan changed', body: 'Open to see what’s new.', data: { url: '/today' } }))) }).catch(() => null);
    const out = await r?.json().catch(() => null);
    const gone = (out?.data || []).flatMap((x: any, k: number) => (x?.details?.error === 'DeviceNotRegistered' ? [phones[k].token] : []));
    if (gone.length) await db.from('devices').delete().in('token', gone);
  }
  return new Response('ok', { headers: cors });
});
