import { Tabs, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setLive, useLive, useStore } from '../../data/store';
import { EventView } from '../../ui/EventView';
import { useRail, useWide } from '../../ui/wide';
import { AddSheet } from '../../ui/AddSheet';
import { R, T, shadow } from '../../ui/theme';
import { Icon, Tap, Txt, center, row } from '../../ui/kit';
import type { IconKey } from '../../ui/paths';

const TABS: Record<string, [string, IconKey]> = { today: ['Today', 'sun'], inbox: ['Inbox', 'inbox'], calendar: ['Calendar', 'cal'], household: ['Household', 'home'] };
/** The clock, signal and camera on iPhone Duo end about this far down. */
const CLOCK = 160;
export default function TabsLayout() {
  const [add, setAdd] = useState(false), i = useSafeAreaInsets(), s = useStore(), { panel } = useLive(), n = s.inbox.length, wide = useWide(), rail = useRail();
  const house = s.settings.mods.shop || s.settings.mods.meals || s.settings.mods.chores;
  return (
    <View style={{ flex: 1 }}>
      <Tabs screenOptions={{ headerShown: false, tabBarPosition: rail ? 'right' : wide ? 'left' : 'bottom' }} tabBar={({ state }) => {
        const tab = (name: string) => { const k = state.routes.findIndex((r) => r.name === name), on = state.index === k, [t, ic] = TABS[name], c = on ? T.ink : T.tabOff; return (
          <Tap key={name} accessibilityRole="tab" aria-selected={on} accessibilityLabel={name === 'inbox' && n ? `Inbox, ${n} to check` : t} onPress={() => { setLive({ panel: null }); router.navigate(`/${name}` as "/today"); }} style={[center, rail ? { width: rail, height: 62, gap: 3 } : wide ? { width: 84, height: 68, gap: 4 } : { flex: 1, height: 56, gap: 3 }]}><View><Icon n={ic} s={25} c={c} />{name === 'inbox' && n ? <View style={[center, { position: 'absolute', right: -10, top: -5, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: T.ink, borderWidth: 2, borderColor: T.bg, paddingHorizontal: 3 }]}><Txt s={10} w={800} c="#fff" l={1.2}>{n}</Txt></View> : null}</View><Txt s={12} w={600} c={c}>{t}</Txt></Tap>); };
        const plus = <Tap accessibilityLabel="Add" onPress={() => setAdd(true)} style={[center, { width: 56, height: wide || rail ? 56 : 48, borderRadius: R, backgroundColor: T.ink }]}><Icon n="plus" s={30} c="#fff" /></Tap>;
        if (rail) return <View accessibilityRole="tablist" style={{ width: rail, alignItems: 'center', justifyContent: 'flex-end', gap: 6, borderLeftWidth: 1, borderLeftColor: T.line, backgroundColor: T.bg, paddingTop: CLOCK, paddingBottom: Math.max(i.bottom, 12) }}>{plus}{tab('today')}{tab('inbox')}{tab('calendar')}{house ? tab('household') : null}</View>;
        if (wide) return <View accessibilityRole="tablist" style={{ alignItems: 'center', gap: 8, borderRightWidth: 1, borderRightColor: T.line, backgroundColor: T.bg, paddingTop: Math.max(i.top, 12) + 8, paddingBottom: Math.max(i.bottom, 12), paddingLeft: i.left }}>{plus}{tab('today')}{tab('inbox')}{tab('calendar')}{house ? tab('household') : null}</View>;
        return <View accessibilityRole="tablist" style={[row, { backgroundColor: T.bg, borderTopWidth: 1, borderTopColor: T.line, paddingHorizontal: 8, paddingTop: 6, paddingBottom: Math.max(i.bottom, 8) }]}>
          {tab('today')}{tab('inbox')}
          <View style={[center, { flex: 1 }]}>{plus}</View>
          {tab('calendar')}{house ? tab('household') : null}
        </View>;
      }}>
        <Tabs.Screen name="today" /><Tabs.Screen name="inbox" /><Tabs.Screen name="calendar" /><Tabs.Screen name="household" />
      </Tabs>
      {panel ? <View role="complementary" aria-label="Event" style={[shadow, { position: 'absolute', left: wide ? undefined : 0, right: rail, top: 0, bottom: 0, width: wide ? 400 : undefined, backgroundColor: T.bg }]}><EventView key={panel.id + panel.day} panel id={panel.id} day={panel.day} onClose={() => setLive({ panel: null })} /></View> : null}
      <AddSheet open={add} onClose={() => setAdd(false)} />
    </View>
  );
}
