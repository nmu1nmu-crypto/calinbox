/** Widgets open the app with links such as calinbox:///inbox. The router usually follows them, but on
 *  iPhone and iPad it can miss one that arrives as the app comes forward. The phone keeps the last link, so check that too:
 *  when it says a link has arrived, and for a few seconds after the app opens. Following a link clears it, so none is followed twice. */
import { requireOptionalNativeModule } from 'expo';
import { addEventListener, clearInitialURL, getLinkingURL } from 'expo-linking';
import { AppState, Platform } from 'react-native';
import { trace } from './trace';

export const screenOf = (url: string | null) => /^calinbox:\/{2,3}(today|inbox|calendar)\/?$/.exec(url || '')?.[1] || '';
export const followLinks = (go: (path: string) => void) => {
  if (Platform.OS !== 'ios') return () => {};
  const take = () => { const u = getLinkingURL(), to = screenOf(u); if (u) trace(`link take ${u} -> ${to}`); if (to) clearInitialURL(); return to; };
  // The router has already opened the link that started the app
  trace('link first take'); take();
  const follow = () => { const to = take(); if (to) go(`/${to}`); };
  let later: ReturnType<typeof setTimeout>[] = [];
  const stop = () => { later.forEach(clearTimeout); later = []; };
  const native = requireOptionalNativeModule('ExpoLinking') as { addListener?: (e: string, f: () => void) => { remove: () => void } } | null;
  const came = native?.addListener?.('onURLReceived', () => { trace('link native event'); follow(); });
  const url = addEventListener('url', () => { trace('link url event'); follow(); });
  const state = AppState.addEventListener('change', (s) => { trace(`app ${s}`); if (s === 'active') { follow(); stop(); later = [700, 2000, 5000].map((ms) => setTimeout(follow, ms)); } });
  return () => { url.remove(); came?.remove(); state.remove(); stop(); };
};
