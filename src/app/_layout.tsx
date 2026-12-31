import { Onest_400Regular } from '@expo-google-fonts/onest/400Regular';
import { Onest_500Medium } from '@expo-google-fonts/onest/500Medium';
import { Onest_600SemiBold } from '@expo-google-fonts/onest/600SemiBold';
import { Onest_700Bold } from '@expo-google-fonts/onest/700Bold';
import { Onest_800ExtraBold } from '@expo-google-fonts/onest/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { localToday } from '../core/dates';
import { afterChange, flush, get, getLive, load, onDropFile, say, setLive, useLive } from '../data/store';
import { onEnded, openFamily, start, sync, whenOpened } from '../data/remote';
import { drop } from '../platform/files';
import { alertState, onOpenAlert, planAlerts } from '../platform/alerts';
import { readBusy, syncCalendar } from '../platform/calendar';
import { keepFresh } from '../platform/background';
import { followLinks } from '../platform/links';
import { fromWatch, toWatch } from '../platform/watch';
import { updateWidgets } from '../widgets';
import { T } from '../ui/theme';
import { Toast } from '../ui/Toast';

void SplashScreen.preventAutoHideAsync();
onDropFile(drop);
onEnded(() => { router.dismissAll?.(); router.replace('/welcome'); say('Your place in this family has ended, so its plan was removed from this phone.'); });

whenOpened(() => { router.dismissAll?.(); router.replace('/'); });

let later: ReturnType<typeof setTimeout> | undefined;
const follow = () => { clearTimeout(later); later = setTimeout(() => { void syncCalendar(); void planAlerts(); updateWidgets(); toWatch(); }, 1500); };
const wake = () => { const today = localToday(); if (today !== getLive().today) setLive({ today }); void sync(); void readBusy(); void alertState().then((alerts) => setLive({ alerts })); follow(); };

export default function Layout() {
  const [fonts, failed] = useFonts({ Onest_400Regular, Onest_500Medium, Onest_600SemiBold, Onest_700Bold, Onest_800ExtraBold });
  const { ready } = useLive(), ok = ready && (fonts || !!failed);
  useEffect(() => { void load().then(async () => { if (get().mode === 'account' && !get().me) await openFamily(); fromWatch(follow); await start(); wake(); void keepFresh(); }); }, []);
  useEffect(() => { if (ok) void SplashScreen.hideAsync(); }, [ok]);
  useEffect(() => {
    afterChange.add(follow);
    const a = AppState.addEventListener('change', (s) => { if (s === 'active') wake(); else void flush(); });
    const n = onOpenAlert((u) => router.push(u as '/today')), l = followLinks((u) => router.navigate(u as '/today'));
    return () => { afterChange.delete(follow); a.remove(); n(); l(); };
  }, []);
  if (!ok) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: T.bg }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: T.bg } }} />
        <Toast />
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
