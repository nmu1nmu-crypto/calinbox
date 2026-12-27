import { Tabs, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../data/store';
import { AddSheet } from '../../ui/AddSheet';
import { R, T } from '../../ui/theme';
import { Icon, Tap, Txt, center, row } from '../../ui/kit';
import type { IconKey } from '../../ui/paths';

const TABS: Record<string, [string, IconKey]> = { today: ['Today', 'sun'], inbox: ['Inbox', 'inbox'], calendar: ['Calendar', 'cal'], household: ['Household', 'home'] };
export default function TabsLayout() {
  const [add, setAdd] = useState(false), i = useSafeAreaInsets(), s = useStore(), n = s.inbox.length;
  const house = s.settings.mods.shop || s.settings.mods.meals || s.settings.mods.chores;
  return (
    <View style={{ flex: 1 }}>
      <Tabs screenOptions={{ headerShown: false }} tabBar={({ state }) => {
        const tab = (name: string) => { const k = state.routes.findIndex((r) => r.name === name), on = state.index === k, [t, ic] = TABS[name], c = on ? T.ink : T.tabOff; return (
          <Tap key={name} accessibilityRole="tab" aria-selected={on} accessibilityLabel={name === 'inbox' && n ? `Inbox, ${n} to check` : t} onPress={() => router.navigate(`/${name}` as "/today")} style={[center, { flex: 1, height: 56, gap: 3 }]}><View><Icon n={ic} s={25} c={c} />{name === 'inbox' && n ? <View style={[center, { position: 'absolute', right: -10, top: -5, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: T.ink, borderWidth: 2, borderColor: T.bg, paddingHorizontal: 3 }]}><Txt s={10} w={800} c="#fff" l={1.2}>{n}</Txt></View> : null}</View><Txt s={12} w={600} c={c}>{t}</Txt></Tap>); };
        return <View accessibilityRole="tablist" style={[row, { backgroundColor: T.bg, borderTopWidth: 1, borderTopColor: T.line, paddingHorizontal: 8, paddingTop: 6, paddingBottom: Math.max(i.bottom, 8) }]}>
          {tab('today')}{tab('inbox')}
          <View style={[center, { flex: 1 }]}><Tap accessibilityLabel="Add" onPress={() => setAdd(true)} style={[center, { width: 56, height: 48, borderRadius: R, backgroundColor: T.ink }]}><Icon n="plus" s={30} c="#fff" /></Tap></View>
          {tab('calendar')}{house ? tab('household') : null}
        </View>;
      }}>
        <Tabs.Screen name="today" /><Tabs.Screen name="inbox" /><Tabs.Screen name="calendar" /><Tabs.Screen name="household" />
      </Tabs>
      <AddSheet open={add} onClose={() => setAdd(false)} />
    </View>
  );
}
