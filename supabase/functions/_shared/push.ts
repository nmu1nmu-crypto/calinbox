// Sends an alert straight to Apple or Google, with no company in between. Phones register as "ios:<code>" or "android:<code>".
// iPhones need three secrets: APNS_KEY (the .p8 file's text), APNS_KEY_ID and APNS_TEAM_ID. Android needs FCM_KEY (the service
// account's JSON file from Firebase). Phones of a kind that has no key are skipped.
export interface Alert { title: string; body: string; url: string }
export interface Keys { key: string; id: string; team: string; google?: string }
export const keysFrom = (get: (name: string) => string | undefined): Keys => ({ key: get('APNS_KEY') || '', id: get('APNS_KEY_ID') || '', team: get('APNS_TEAM_ID') || '', google: get('FCM_KEY') || '' });
const TOPIC = 'app.calinbox';

const b64 = (x: string | Uint8Array) => btoa(typeof x === 'string' ? x : String.fromCharCode(...x)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
/** Apple's proof that an alert is from us. It lasts an hour, and Apple refuses new ones made more often than every 20 minutes. */
export const sign = async (k: Keys, now = Date.now()) => {
  const der = Uint8Array.from(atob(k.key.replace(/-----[^-]+-----|\\n|\s/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = `${b64(JSON.stringify({ alg: 'ES256', kid: k.id }))}.${b64(JSON.stringify({ iss: k.team, iat: Math.floor(now / 1000) }))}`;
  return `${head}.${b64(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(head))))}`;
};
let last = { jwt: '', at: 0 };

const toApple = async (ours: string[], a: Alert, k: Keys, send: typeof fetch, reached: string[]): Promise<string[]> => {
  if (!k.key || !k.id || !k.team) { console.error('iPhone alerts are off: the Apple key is not set.'); return []; }
  if (Date.now() - last.at > 40 * 60_000) last = { jwt: await sign(k), at: Date.now() };
  return Promise.all(ours.map(async (t) => {
    try {
      const r = await send(`https://api.push.apple.com/3/device/${t.slice(4)}`, {
        method: 'POST',
        headers: { authorization: `bearer ${last.jwt}`, 'apns-topic': TOPIC, 'apns-push-type': 'alert', 'apns-priority': '10', 'apns-expiration': String(Math.floor(Date.now() / 1000) + 86400) },
        // "content-available" lets the app fetch the change, so the watch and widgets have it too. The app reads the page to open from "body".
        body: JSON.stringify({ aps: { alert: { title: a.title, body: a.body }, 'content-available': 1 }, body: { url: a.url } }),
      });
      if (r.ok) { reached.push(t); return ''; }
      const why = (await r.json().catch(() => null))?.reason || r.status;
      if (r.status === 410 || why === 'BadDeviceToken') return t;
      console.error('Apple refused an alert:', why);
    } catch (e) { console.error('Apple could not be reached:', String(e)); }
    return '';
  }));
};

interface Account { project_id: string; client_email: string; private_key: string }
/** Google swaps a signed note from our service account for a pass that lasts an hour. */
export const signGoogle = async (g: Account, now = Date.now()) => {
  const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(g.private_key.replace(/-----[^-]+-----|\\n|\s/g, '')), (c) => c.charCodeAt(0)), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const iat = Math.floor(now / 1000), head = `${b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64(JSON.stringify({ iss: g.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 }))}`;
  return `${head}.${b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(head))))}`;
};
let pass = { token: '', until: 0 };
const toGoogle = async (ours: string[], a: Alert, k: Keys, send: typeof fetch, reached: string[]): Promise<string[]> => {
  if (!k.google) { console.error('Android alerts are off: the Google key is not set.'); return []; }
  let g: Account; try { g = JSON.parse(k.google); } catch { console.error('The Google key is not the whole JSON file.'); return []; }
  try {
    if (Date.now() > pass.until) {
      const r = await send('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: await signGoogle(g) }).toString() });
      if (!r.ok) { console.error('Google refused the key:', r.status); return []; }
      pass = { token: (await r.json()).access_token, until: Date.now() + 50 * 60_000 };
    }
  } catch (e) { console.error('Google could not be reached:', (e as Error).name); return []; }
  return Promise.all(ours.map(async (t) => {
    try {
      // Sent as data, so the app shows it itself with its own icon and knows which page to open.
      const r = await send(`https://fcm.googleapis.com/v1/projects/${g.project_id}/messages:send`, { method: 'POST', headers: { authorization: `Bearer ${pass.token}`, 'content-type': 'application/json' }, body: JSON.stringify({ message: { token: t.slice(8), android: { priority: 'HIGH', ttl: '86400s' }, data: { title: a.title, message: a.body, channelId: 'family', body: JSON.stringify({ url: a.url }) } } }) });
      if (r.ok) { reached.push(t); return ''; }
      const why = (await r.json().catch(() => null))?.error, code = why?.details?.find((d: { errorCode?: string }) => d.errorCode)?.errorCode || why?.status || r.status;
      if (code === 'UNREGISTERED') return t;
      console.error('Google refused an alert:', code);
    } catch (e) { console.error('Google could not be reached:', (e as Error).name); }
    return '';
  }));
};

/** Returns the phones that no longer have the app, so they can be forgotten. `reached` collects the ones Apple or Google accepted. */
export const push = async (phones: string[], a: Alert, k: Keys, send: typeof fetch = fetch, reached: string[] = []): Promise<string[]> => {
  const apple = phones.filter((t) => /^ios:[0-9a-f]{64,200}$/i.test(t)), google = phones.filter((t) => /^android:[\w:-]{20,4096}$/.test(t));
  const gone = await Promise.all([apple.length ? toApple(apple, a, k, send, reached) : [], google.length ? toGoogle(google, a, k, send, reached) : []]);
  return gone.flat().filter(Boolean);
};
