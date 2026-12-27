/** Checks the Apple account before a Mac is used: the key works, the app's id is registered and the app exists in App Store Connect. */
import { sign } from 'node:crypto';

const { APPLE_KEY: key, APPLE_KEY_ID: kid, APPLE_ISSUER_ID: iss, APPLE_TEAM_ID: team } = process.env, ID = 'app.calinbox';
const stop = (m) => { console.log(`::error::${m}`); process.exit(1); };
const missing = ['APPLE_KEY', 'APPLE_KEY_ID', 'APPLE_ISSUER_ID', 'APPLE_TEAM_ID'].filter((n) => !process.env[n]?.trim());
if (missing.length) stop(`Add these secrets in the repository settings: ${missing.join(', ')}`);
if (!/BEGIN PRIVATE KEY/.test(key)) stop('APPLE_KEY must hold the whole text of the .p8 file, including the BEGIN and END lines');
if (!/^[A-Z0-9]{10}$/.test(team.trim())) stop('APPLE_TEAM_ID should be 10 letters and numbers');
const b64 = (x) => Buffer.from(JSON.stringify(x)).toString('base64url'), now = Math.floor(Date.now() / 1000);
const head = `${b64({ alg: 'ES256', kid: kid.trim(), typ: 'JWT' })}.${b64({ iss: iss.trim(), iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
let token; try { token = `${head}.${sign('sha256', Buffer.from(head), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`; } catch { stop('APPLE_KEY could not be read. Paste the .p8 file again'); }
const api = async (path, body) => {
  const r = await fetch('https://api.appstoreconnect.apple.com/v1/' + path, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) stop(`Apple said ${r.status}: ${(j.errors || []).map((e) => e.detail || e.title).join('; ') || path}`);
  return j;
};
const ids = (await api(`bundleIds?filter[identifier]=${ID}&limit=200`)).data.filter((x) => x.attributes.identifier === ID);
if (!ids.length) { await api('bundleIds', { data: { type: 'bundleIds', attributes: { identifier: ID, name: 'CalInbox', platform: 'IOS' } } }); console.log(`Registered ${ID}`); }
const apps = (await api(`apps?filter[bundleId]=${ID}`)).data.filter((x) => x.attributes.bundleId === ID);
if (!apps.length) stop(`The key works and ${ID} is registered. Now add the app in App Store Connect: Apps, +, New App, iOS, bundle ID ${ID}`);
console.log(`Ready: ${apps[0].attributes.name}`);
