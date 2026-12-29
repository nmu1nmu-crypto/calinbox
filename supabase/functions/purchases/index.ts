// Keeps each family's paid plan up to date. RevenueCat calls it when something changes, and a phone calls it just after buying.
// Either way it asks RevenueCat what is true now, so an old, repeated or made-up message can't give anyone a plan.
// Secrets: PURCHASES_KEY (RevenueCat's secret API key) and PURCHASES_HOOK (the Authorization value set on its webhook). Without them it does nothing.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { familiesIn, paidUntil, same } from './lib.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const key = Deno.env.get('PURCHASES_KEY') || '', hook = Deno.env.get('PURCHASES_HOOK') || '';
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info' };

const check = async (family: string) => {
  const { data } = await db.from('families').select('id').eq('id', family).maybeSingle(); if (!data) return;
  const r = await fetch(`https://api.revenuecat.com/v1/subscribers/${family}`, { headers: { authorization: `Bearer ${key}` } });
  if (!r.ok) throw new Error(`RevenueCat answered ${r.status}`);
  const { error } = await db.rpc('set_paid', { fam: family, until: paidUntil(await r.json()) }); if (error) throw error;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!key || !hook) return new Response('off', { status: 503, headers: cors });
  const auth = req.headers.get('authorization') || '';
  try {
    if (same(auth, hook)) { const { event } = await req.json(); for (const f of familiesIn(event)) await check(f); return new Response('ok'); }
    const { data: { user } } = await db.auth.getUser(auth.replace(/^Bearer /i, '')); if (!user) return new Response('no', { status: 401, headers: cors });
    const { data: me } = await db.from('members').select('family_id').eq('user_id', user.id).maybeSingle(); if (me) await check(me.family_id);
    return new Response('ok', { headers: cors });
  } catch (e) { console.error('Purchase check failed:', (e as Error).message); return new Response('later', { status: 500, headers: cors }); }
});
