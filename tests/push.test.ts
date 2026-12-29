import { describe, expect, it, vi } from 'vitest';
import { push, sign } from '../supabase/functions/_shared/push';

const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const pem = `-----BEGIN PRIVATE KEY-----\n${Buffer.from(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toString('base64').replace(/(.{64})/g, '$1\n')}\n-----END PRIVATE KEY-----\n`;
const keys = { key: pem, id: 'KEY1234567', team: 'TEAM123456' }, phone = 'ios:' + 'ab'.repeat(32), other = 'ios:' + 'cd'.repeat(32), alert = { title: 'T', body: 'B', url: '/today' };

describe('alerts through Apple', () => {
  it('signs a proof that Apple can check', async () => {
    for (const key of [pem, pem.replace(/\n/g, '\\n'), pem.replace(/\n/g, ' ')]) {
      const [h, p, sig] = (await sign({ ...keys, key }, 1_800_000_000_000)).split('.');
      expect(JSON.parse(Buffer.from(h, 'base64url').toString())).toEqual({ alg: 'ES256', kid: 'KEY1234567' });
      expect(JSON.parse(Buffer.from(p, 'base64url').toString())).toEqual({ iss: 'TEAM123456', iat: 1_800_000_000 });
      expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, Buffer.from(sig, 'base64url'), Buffer.from(`${h}.${p}`))).toBe(true);
    }
  });
  it('sends one alert to each phone and reports phones that have gone', async () => {
    const send = vi.fn(async (u: string) => (u.includes('cd') ? new Response('{"reason":"Unregistered"}', { status: 410 }) : new Response(null, { status: 200 })));
    expect(await push([phone, other, 'ExponentPushToken[old]', 'ios:../../x'], alert, keys, send as unknown as typeof fetch)).toEqual([other]);
    expect(send).toHaveBeenCalledTimes(2);
    const [url, o] = send.mock.calls[0] as unknown as [string, { headers: Record<string, string>; body: string }];
    expect(url).toBe('https://api.push.apple.com/3/device/' + 'ab'.repeat(32));
    expect(o.headers['apns-topic']).toBe('app.calinbox');
    expect(JSON.parse(o.body)).toEqual({ aps: { alert: { title: 'T', body: 'B' }, 'content-available': 1 }, body: { url: '/today' } });
  });
  it('sends nothing without a key, and keeps phones when Apple refuses for another reason', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {}), no = vi.fn(async () => new Response('{"reason":"InvalidProviderToken"}', { status: 403 }));
    expect(await push([phone], alert, { ...keys, key: '' }, no as unknown as typeof fetch)).toEqual([]); expect(no).not.toHaveBeenCalled();
    expect(await push([phone], alert, keys, no as unknown as typeof fetch)).toEqual([]); expect(log).toHaveBeenCalled(); log.mockRestore();
  });
});

describe('alerts through Google', () => {
  const droid = 'android:' + 'aB3_-:'.repeat(20), old = 'android:' + 'zz'.repeat(20);
  it('swaps the key for a pass, sends to each phone and reports phones that have gone', async () => {
    const rsa = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
    const google = JSON.stringify({ project_id: 'p1', client_email: 'x@p1.example', private_key: `-----BEGIN PRIVATE KEY-----\n${Buffer.from(await crypto.subtle.exportKey('pkcs8', rsa.privateKey)).toString('base64')}\n-----END PRIVATE KEY-----\n` });
    const send = vi.fn(async (u: string, o: { body: string }) => (u.includes('oauth2') ? new Response('{"access_token":"pass"}') : o.body.includes('zz') ? new Response('{"error":{"status":"NOT_FOUND","details":[{"errorCode":"UNREGISTERED"}]}}', { status: 404 }) : new Response('{}')));
    expect(await push([droid, old], alert, { ...keys, google }, send as unknown as typeof fetch)).toEqual([old]);
    const jwt = new URLSearchParams(send.mock.calls[0][1].body).get('assertion')!.split('.');
    expect(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', rsa.publicKey, Buffer.from(jwt[2], 'base64url'), Buffer.from(`${jwt[0]}.${jwt[1]}`))).toBe(true);
    const m = JSON.parse(send.mock.calls[1][1].body).message; expect(m.token).toBe(droid.slice(8)); expect(JSON.parse(m.data.body)).toEqual({ url: '/today' });
  });
  it('is quiet without a key', async () => { const log = vi.spyOn(console, 'error').mockImplementation(() => {}), no = vi.fn(); expect(await push([droid], alert, keys, no as unknown as typeof fetch)).toEqual([]); expect(no).not.toHaveBeenCalled(); log.mockRestore(); });
});
