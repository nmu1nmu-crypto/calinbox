// Tells the rest of the family that the plan changed or a message arrived, and one person that a private message, a lift question or its answer is waiting.
// The alert never says what changed, what was written, or for whom.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { keysFrom, push, type Alert } from '../_shared/push.ts';

const url = Deno.env.get('SUPABASE_URL')!, db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const keys = keysFrom((n) => Deno.env.get(n));
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info' };
const send = async (phones: { token: string }[] | null, alert: Alert) => {
  const reached: string[] = [], gone = await push((phones || []).map((p) => p.token), alert, keys, fetch, reached);
  if (gone.length) await db.from('devices').delete().in('token', gone);
  return reached.length;
};

Deno.serve(async (req) => {
  const ok = () => new Response('ok', { headers: cors });
  if (req.method === 'OPTIONS') return ok();
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /i, '');
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return new Response('no', { status: 401, headers: cors });
  const { data: me } = await db.from('members').select('family_id').eq('user_id', user.id).maybeSingle();
  if (!me) return ok();
  const { what, asks, messages, token: phone } = await req.json().catch(() => ({ what: '', asks: [] }));

  if (what === 'test') {
    // Someone checking that alerts reach the device in their hand. It can only go to a device of their own.
    const { data: own } = await db.from('devices').select('token').eq('user_id', user.id).eq('token', String(phone || ''));
    if (!own?.length) return ok();
    const n = await send(own, { title: 'CalInbox test alert', body: 'Alerts work on this device.', url: '/today' });
    return new Response(n ? 'sent' : 'refused', { headers: cors });
  }

  if (what === 'private') {
    // Only the person it was sent to is told, and never who it is from or what it says.
    for (const id of (Array.isArray(messages) ? messages : []).slice(0, 10)) {
      const { data: to } = await db.rpc('claim_private', { message: String(id), who: user.id });
      if (!to) continue;
      const { data: phones } = await db.from('devices').select('token').eq('family_id', me.family_id).eq('user_id', to).eq('want_messages', true);
      await send(phones, { title: 'You have a private message', body: 'Open to read it.', url: '/messages' });
    }
    return ok();
  }

  if (what === 'ask') {
    // Lift questions go only to the person they are for. Each question and each answer sends one alert.
    for (const x of (Array.isArray(asks) ? asks : []).slice(0, 10)) {
      const { data: to } = await db.rpc('claim_ask', { ask: String(x?.id || ''), who: user.id });
      if (!to) continue;
      const { data: phones } = await db.from('devices').select('token').eq('family_id', me.family_id).eq('user_id', to).eq('want_asks', true);
      await send(phones, x?.state === 'open' ? { title: 'Can you help with a lift?', body: 'Open to see who needs taking, and answer.', url: '/today' } : { title: 'Your lift question was answered', body: 'Open to see the answer.', url: '/today' });
    }
    return ok();
  }

  const message = what === 'message';
  // Several edits in a row send one alert, not one each.
  const { data: first } = message ? await db.rpc('claim_message', { who: user.id }) : await db.rpc('claim_alert', { fam: me.family_id });
  if (!first) return ok();
  // Everyone who has joined the family, on every phone they use, apart from whoever made the change.
  const { data: phones } = await db.from('devices').select('token').eq('family_id', me.family_id).eq(message ? 'want_messages' : 'want_changes', true).neq('user_id', user.id);
  await send(phones, message ? { title: 'New message from your family', body: 'Open to read it.', url: '/today' } : { title: 'The family plan changed', body: 'Open to see what’s new.', url: '/today' });
  return ok();
});
