/** Widgets open the app with links such as calinbox:///inbox. The router usually follows them, but on
 *  iPhone it can miss one that arrives as the app comes forward. The phone keeps the last link, so check it too. */
import { addEventListener, clearInitialURL, getLinkingURL } from 'expo-linking';
import { AppState, Platform } from 'react-native';

export const screenOf = (url: string | null) => /^calinbox:\/{2,3}(today|inbox|calendar)\/?$/.exec(url || '')?.[1] || '';
export const followLinks = (go: (path: string) => void) => {
  if (Platform.OS !== 'ios') return () => {};
  const take = () => { const to = screenOf(getLinkingURL()); if (to) clearInitialURL(); return to; };
  // The router has already opened the link that started the app
  take();
  const follow = () => { const to = take(); if (to) go(`/${to}`); };
  let soon: ReturnType<typeof setTimeout> | undefined;
  const url = addEventListener('url', follow);
  const state = AppState.addEventListener('change', (s) => { if (s === 'active') { follow(); clearTimeout(soon); soon = setTimeout(follow, 700); } });
  return () => { url.remove(); state.remove(); clearTimeout(soon); };
};
