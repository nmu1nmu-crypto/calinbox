import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { goalLine, tickChore } from '../(tabs)/household';
import { rows, starsOf, useLive, useStore } from '../../data/store';
import { R, T, pale } from '../../ui/theme';
import { Btn, Face, H1, Icon, Page, Sheet, Star, Tap, Txt, center, row } from '../../ui/kit';

/** The child's own screen: big pictures, nothing else to open, and a small sum to get out. */
export default function Kid() {
  const { id } = useLocalSearchParams<{ id: string }>(), s = useStore(), { today } = useLive(), p = s.t.people[id], i = useSafeAreaInsets(), [ask, setAsk] = useState<number[] | null>(null), [no, setNo] = useState(false);
  useEffect(() => { const h = BackHandler.addEventListener('hardwareBackPress', () => true); return () => h.remove(); }, []);
  if (!p) return null;
  const list = rows(s, 'chores').filter((c) => c.personId === id).sort((a, b) => a.order - b.order), stars = starsOf(s, p);
  const out = () => { const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4); setNo(false); setAsk([a, b]); };
  const answers = ask ? [ask[0] * ask[1], ask[0] * ask[1] + ask[0], ask[0] * ask[1] - 4].sort((x, y) => (x * 7) % 10 - (y * 7) % 10) : [];
  return (
    <View style={{ flex: 1 }}>
      <Page bg={pale(p.color)} max={900} gap={16}>
        <View style={[row, { gap: 16, paddingTop: i.top ? 0 : 8 }]}><Face person={p} s={84} /><H1 size={40} style={{ flex: 1 }}>Hi {p.name}!</H1></View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, flexGrow: 1 }}>{list.map((c) => { const d = s.t.chore_done[`${c.id}-${today}`], on = !!d && !d.deleted; return (
          <Tap key={c.id} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={c.t} onPress={() => tickChore(c.id, p.id, today, !on)} style={[center, { flexGrow: 1, flexBasis: '45%', minHeight: 190, borderRadius: R, backgroundColor: on ? T.ink : '#fff', gap: 14, padding: 14 }]}><Icon n={on ? 'star' : c.icon} s={78} c={on ? '#FFCF4A' : T.ink} w={1.9} /><Txt s={22} w={700} c={on ? '#FFCF4A' : T.ink} style={{ textAlign: 'center' }}>{c.t}</Txt></Tap>); })}</View>
        <View style={[row, { gap: 14, backgroundColor: '#fff', borderRadius: R, padding: 18 }]}><Txt s={34} w={700}>{stars}</Txt><Star s={34} c="#F2A900" /><Txt w={600} style={{ flex: 1 }}>{goalLine(p, stars)}</Txt></View>
        <Btn t="Give back to a grown-up" onPress={out} />
      </Page>
      <Sheet open={!!ask} onClose={() => setAsk(null)} title="Grown-ups only">
        {ask ? <><Txt s={20} w={600}>What is {ask[0]} times {ask[1]}?</Txt><View style={[row, { gap: 10 }]}>{answers.map((n) => <View key={n} style={{ flex: 1 }}><Btn tone="fog" t={String(n)} onPress={() => (n === ask[0] * ask[1] ? router.back() : setNo(true))} /></View>)}</View>{no ? <Txt role="status" c={T.sub}>Not quite. Ask a grown-up.</Txt> : null}</> : null}
      </Sheet>
    </View>
  );
}
