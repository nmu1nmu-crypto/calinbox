import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fresh, getLive, set, stamp } from '../data/store';
import { hasServer, signIn } from '../data/remote';
import { sample } from '../data/sample';
import { PEOPLE_COLORS as C, SKIN, T, font } from '../ui/theme';
import { Btn, Face, LinkBtn, Txt, Wordmark, center } from '../ui/kit';
import type { Person } from '../core/types';

const P = (color: string, hair: Person['hair']): Person => ({ id: hair, updatedAt: '', name: '', label: '', kind: 'adult', color, hair, skin: SKIN[1], order: 0 });
const ART: [Person, number, [number, number]][] = [[P(C.blue, 'short'), 40, [150, 70]], [P(C.coral, 'long'), 0, [96, 120]], [P(C.yellow, 'spiky'), 70, [90, 110]], [P(C.green, 'buns'), 24, [120, 80]]];

export default function Welcome() {
  const i = useSafeAreaInsets();
  const here = () => { set({ ...fresh(), mode: 'phone' }); router.push('/family'); };
  return (
    <View style={{ flex: 1, backgroundColor: T.bg, paddingTop: i.top + 16, paddingBottom: Math.max(i.bottom, 16) + 8, paddingLeft: 20 + i.left, paddingRight: 20 + i.right }}>
      <View aria-hidden style={{ flex: 1, flexDirection: 'row', gap: 6, maxHeight: 330, minHeight: 180, overflow: 'hidden' }}>
        {ART.map(([p, top, hs]) => <View key={p.id} style={{ flex: 1, paddingTop: top, gap: 14 }}>{hs.map((h, k) => <View key={k} style={{ height: h, borderRadius: 14, backgroundColor: p.color, alignItems: 'center', paddingTop: 8 }}>{k ? null : <Face person={p} s={62} />}</View>)}</View>)}
      </View>
      <View style={{ flexGrow: 1, justifyContent: 'center', gap: 12, paddingVertical: 14 }}>
        <Wordmark />
        <Txt accessibilityRole="header" style={font(39, 700, 1.04)}>Everyone’s day, side by side</Txt>
        <Txt s={17} c={T.sub}>Share a school message. You check it. Everyone knows the plan.</Txt>
      </View>
      <View style={{ gap: 10 }}>
        {hasServer ? <Btn t={signIn.apple || signIn.google ? 'Sign in or create an account' : 'Continue with email'} onPress={() => router.push('/sign-in')} /> : null}
        <Btn t={hasServer ? 'Just use it on this phone' : 'Set up my family'} tone={hasServer ? 'fog' : 'ink'} onPress={here} />
        <View style={center}><LinkBtn t="Look around with a sample family" onPress={() => { set(sample(getLive().today || stamp().slice(0, 10))); router.replace('/today'); }} /></View>
      </View>
    </View>
  );
}
