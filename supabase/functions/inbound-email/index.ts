// Receives emails that parents forward to their family's address (from Postmark's inbound webhook).
// It stores the email for the family's own phone to collect and read. Nothing here reads or analyses it.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { keysFrom, push } from '../_shared/push.ts';
import { fileKind, familyName, plain, same } from './lib.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const user = Deno.env.get('INBOUND_USER') || '', pass = Deno.env.get('INBOUND_PASS') || '', domain = Deno.env.get('INBOUND_DOMAIN') || 'in.calinbox.squareup365.com';
const keys = keysFrom((n) => Deno.env.get(n));
const MAX = 10 * 1024 * 1024;

Deno.serve(async (req) => {
  // Without a password set, nobody gets in.
  if (!user || !pass || !same(req.headers.get('authorization') || '', 'Basic ' + btoa(`${user}:${pass}`))) return new Response('no', { status: 401 });
  if (req.method !== 'POST' || Number(req.headers.get('content-length') || 0) > 40 * 1024 * 1024) return new Response('no', { status: 400 });
  let m: any; try { m = await req.json(); } catch { return new Response('no', { status: 400 }); }
  const to = [m.OriginalRecipient, ...(m.ToFull || []).map((x: any) => x?.Email), ...(m.CcFull || []).map((x: any) => x?.Email)];
  const name = familyName(to, domain); if (!name) return new Response('ok');
  const { data: family, error } = await db.from('families').select('id').eq('mail_name', name).maybeSingle();
  if (error) return new Response('later', { status: 500 });
  if (!family) return new Response('ok'); // the sender isn't told whether an address exists
  const { count } = await db.from('mail').select('id', { count: 'exact', head: true }).eq('family_id', family.id);
  if ((count || 0) >= 50) return new Response('ok'); // nobody has opened the app for a while, or someone is sending junk

  const files: { path: string; type: string }[] = [];
  for (const a of (m.Attachments || []).slice(0, 5)) {
    try {
      if (typeof a?.Content !== 'string' || a.Content.length > MAX * 1.4) continue;
      const bytes = Uint8Array.from(atob(a.Content), (c) => c.charCodeAt(0)), kind = fileKind(bytes);
      if (!kind || bytes.length > MAX || (a.ContentID && kind.ext !== 'pdf')) continue; // logos inside the email are skipped
      const path = `${family.id}/${crypto.randomUUID()}.${kind.ext}`;
      const up = await db.storage.from('mail').upload(path, bytes, { contentType: kind.type });
      if (!up.error) files.push({ path, type: kind.type });
    } catch { /* one bad file doesn't lose the email */ }
  }
  const save = await db.from('mail').insert({ family_id: family.id, sender: String(m.From || '').slice(0, 200), subject: String(m.Subject || '').slice(0, 300), body: plain(m.TextBody, m.HtmlBody).slice(0, 60000), files });
  if (save.error) { if (files.length) await db.storage.from('mail').remove(files.map((f) => f.path)); return new Response('later', { status: 500 }); }

  const { data: phones } = await db.from('devices').select('token, user_id').eq('family_id', family.id).eq('want_new', true);
  const { data: grown } = await db.from('members').select('user_id').eq('family_id', family.id).eq('role', 'adult');
  const gone = await push((phones || []).filter((p) => (grown || []).some((g) => g.user_id === p.user_id)).map((p) => p.token), { title: 'New email to check', body: 'Open your inbox to see what it says.', url: '/inbox' }, keys);
  if (gone.length) await db.from('devices').delete().in('token', gone);
  return new Response('ok');
});
