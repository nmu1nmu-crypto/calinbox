import { Onest_400Regular } from '@expo-google-fonts/onest/400Regular';
import { Onest_500Medium } from '@expo-google-fonts/onest/500Medium';
import { Onest_600SemiBold } from '@expo-google-fonts/onest/600SemiBold';
import { Onest_700Bold } from '@expo-google-fonts/onest/700Bold';
import { Onest_800ExtraBold } from '@expo-google-fonts/onest/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack, router, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { localToday } from '../core/dates';
import { afterChange, flush, getLive, load, onDropFile, setLive, useLive } from '../data/store';
import { openFamily, start, sync } from '../data/remote';
import { get } from '../data/store';
import { drop } from '../platform/files';
import { onOpenAlert, planAlerts } from '../platform/alerts';
import { readBusy, syncCalendar } from '../platform/calendar';
import { T } from '../ui/theme';
import { Toast } from '../ui/Toast';

void SplashScreen.preventAutoHideAsync();
onDropFile(drop);

let later: ReturnType<typeof setTimeout> | undefined;
const follow = () => { clearTimeout(later); later = setTimeout(() => { void syncCalendar(); void planAlerts(); }, 1500); };
const wake = () => { const today = localToday(); if (today !== getLive().today) setLive({ today }); void sync(); void readBusy(); follow(); };

export default function Layout() {
  const [fonts, failed] = useFonts({ Onest_400Regular, Onest_500Medium, Onest_600SemiBold, Onest_700Bold, Onest_800ExtraBold });
  const { ready } = useLive(), { width } = useWindowDimensions(), path = usePathname(), ok = ready && (fonts || !!failed);
  useEffect(() => { void load().then(async () => { if (get().mode === 'account') { if (!get().me) await openFamily(); await start(); } wake(); }); }, []);
  useEffect(() => { if (ok) void SplashScreen.hideAsync(); }, [ok]);
  useEffect(() => {
    afterChange.add(follow);
    const a = AppState.addEventListener('change', (s) => { if (s === 'active') wake(); else void flush(); });
    const n = onOpenAlert((u) => router.push(u as '/today'));
    return () => { afterChange.delete(follow); a.remove(); n(); };
  }, []);
  if (!ok) return null;
  // On a computer the phone screens keep a phone's width. The kitchen tablet view uses it all.
  const narrow = Platform.OS === 'web' && width > 560 && !path.startsWith('/wall');
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: narrow ? T.page : T.bg, alignItems: narrow ? 'center' : undefined }}>
        <View style={{ flex: 1, width: narrow ? 430 : '100%', overflow: 'hidden', backgroundColor: T.bg }}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: T.bg } }} />
          <Toast />
        </View>
      </View>
    </SafeAreaProvider>
  );
}
