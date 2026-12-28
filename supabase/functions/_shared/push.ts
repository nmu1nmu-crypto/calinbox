// Sends an alert straight to Apple, with no company in between. Phones register as "ios:<Apple's code for the phone>".
// Needs three secrets: APNS_KEY (the .p8 file's text), APNS_KEY_ID and APNS_TEAM_ID. Without them nothing is sent.
export interface Alert { title: string; body: string; url: string }
export interface Keys { key: string; id: string; team: string }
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

/** Returns the phones that no longer have the app, so they can be forgotten. */
export const push = async (phones: string[], a: Alert, k: Keys, send: typeof fetch = fetch): Promise<string[]> => {
  const ours = phones.filter((t) => /^ios:[0-9a-f]{64,200}$/i.test(t));
  if (!ours.length) return [];
  if (!k.key || !k.id || !k.team) { console.error('Alerts are off: the Apple key is not set.'); return []; }
  if (Date.now() - last.at > 40 * 60_000) last = { jwt: await sign(k), at: Date.now() };
  const gone = await Promise.all(ours.map(async (t) => {
    try {
      const r = await send(`https://api.push.apple.com/3/device/${t.slice(4)}`, {
        method: 'POST',
        headers: { authorization: `bearer ${last.jwt}`, 'apns-topic': TOPIC, 'apns-push-type': 'alert', 'apns-priority': '10', 'apns-expiration': String(Math.floor(Date.now() / 1000) + 86400) },
        // The app reads the page to open from "body", which is where expo-notifications looks.
        body: JSON.stringify({ aps: { alert: { title: a.title, body: a.body } }, body: { url: a.url } }),
      });
      if (r.ok) return '';
      const why = (await r.json().catch(() => null))?.reason || r.status;
      if (r.status === 410 || why === 'BadDeviceToken') return t;
      console.error('Apple refused an alert:', why);
    } catch (e) { console.error('Apple could not be reached:', String(e)); }
    return '';
  }));
  return gone.filter(Boolean);
};
