import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { withIdToken } from '../data/remote';

export const withApple = async () => {
  const nonce = Crypto.randomUUID(), hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  try {
    // Only the email is asked for. We never need a surname.
    const c = await AppleAuthentication.signInAsync({ requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL], nonce: hashed });
    return c.identityToken ? withIdToken('apple', c.identityToken, nonce) : 'Apple didn’t finish signing you in. Please try again.';
  } catch (e: any) { return e?.code === 'ERR_REQUEST_CANCELED' ? 'Sign-in was cancelled.' : 'Apple didn’t finish signing you in. Please try again.'; }
};
/** Google's own page, with the code exchanged on the phone (PKCE), so no secret is in the app. */
export const withGoogle = async () => {
  WebBrowser.maybeCompleteAuthSession();
  const clientId = (process.env.EXPO_OS === 'ios' ? process.env.EXPO_PUBLIC_GOOGLE_IOS_ID : process.env.EXPO_PUBLIC_GOOGLE_ANDROID_ID) || '';
  if (!clientId) return 'Google sign-in isn’t set up yet.';
  const redirectUri = `com.googleusercontent.apps.${clientId.split('.')[0]}:/oauthredirect`;
  const site = { authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth', tokenEndpoint: 'https://oauth2.googleapis.com/token' };
  const req = new AuthSession.AuthRequest({ clientId, redirectUri, scopes: ['openid', 'email'], usePKCE: true });
  const r = await req.promptAsync(site);
  if (r.type !== 'success') return 'Sign-in was cancelled.';
  const t = await AuthSession.exchangeCodeAsync({ clientId, code: r.params.code, redirectUri, extraParams: { code_verifier: req.codeVerifier || '' } }, site);
  return t.idToken ? withIdToken('google', t.idToken) : 'Google didn’t finish signing you in. Please try again.';
};
