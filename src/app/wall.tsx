import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clock, dayLong, dayName, localTime, plus } from '../core/dates';
import { columns } from '../core/layout';
import { onDay } from '../core/recur';
import { going, isFor, list as list_ } from '../core/who';
import { forName, label, occ, people, rows, takenName, useLive, useStore } from '../data/store';
import { R, T, pale } from '../ui/theme';
import { EventRow, Face, H1, H2, Icon, IconBtn, Tick, Txt, center, row } from '../ui/kit';
import { tickChore } from './(tabs)/household';

/** For a tablet on the kitchen wall: a column each, readable from across the room. */
export default function Wall() {
  useKeepAwake();
  const s = useStore(), { today } = useLive(), i = useSafeAreaInsets(), { width } = useWindowDimensions(), [now, setNow] = useState(localTime()), all = people(s);
  useEffect(() => { const t = setInterval(() => setNow(localTime()), 10_000); return () => clearInterval(t); }, []);
  const list = useMemo(() => onDay(occ(s, today, today), today), [s, today]), next = useMemo(() => onDay(occ(s, plus(today, 1), plus(today, 1)), plus(today, 1)), [s, today]);
  const cols = columns(list, all), shared = list.filter((e) => !all.some((p) => isFor(e, p.id))), meal = s.t.meals[today], col = Math.max(210, (width - 40 - i.left - i.right - 12 * (cols.length - 1)) / Math.max(1, cols.length));
  return (
    <ScrollView style={{ flex: 1, backgroundColor: T.bg }} contentContainerStyle={{ flexGrow: 1, paddingTop: Math.max(i.top, 14) + 6, paddingBottom: i.bottom + 20, paddingLeft: i.left + 20, paddingRight: i.right + 20, gap: 16 }}>
      <View style={[row, { gap: 16 }]}><View style={{ flex: 1 }}><H1 size={38}>{dayLong(today)}</H1></View><Txt s={38} w={700} l={1.1}>{clock(now)}</Txt><IconBtn n="x" label="Close the tablet view" onPress={() => (router.canGoBack() ? router.back() : router.replace('/today'))} /></View>
      {shared.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{shared.map((e) => <View key={e.key} style={{ flexGrow: 1, flexBasis: 260 }}><EventRow e={e} onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id, day: e.day } })} /></View>)}</View> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 1 }} contentContainerStyle={{ gap: 12, flexGrow: 1 }}>
        {cols.map((p) => { const mine = list.filter((e) => isFor(e, p.id)), runs = list.filter((e) => !isFor(e, p.id) && (e.who === p.id || e.back === p.id)), jobs = s.settings.mods.chores ? rows(s, 'chores').filter((c) => c.personId === p.id).sort((a, b) => a.order - b.order) : []; return (
          <View key={p.id} style={{ width: col, borderRadius: R, backgroundColor: pale(p.color), padding: 14, gap: 10 }}>
            <View style={[row, { gap: 12 }]}><Face person={p} s={60} /><H2 size={26} style={{ flex: 1 }}>{p.name}</H2></View>
            {mine.map((e) => <View key={e.key} accessible style={{ backgroundColor: p.color, borderRadius: 12, padding: 12 }}><Txt s={15} w={600}>{e.start ? clock(e.start) : 'All day'}</Txt><Txt s={20} w={700} l={1.15}>{e.title}</Txt>{p.kind !== 'adult' ? <Txt s={15} w={500}>{!e.who && !going(e, all).alone ? `With ${list_(going(e, all).all.filter((x) => x.kind === 'adult').map((x) => x.label || x.name))}` : e.who ? `${label(s, e.who)} taking` : p.kind === 'pet' ? 'Nobody taking yet' : 'No driver yet'}</Txt> : null}</View>)}
            {runs.map((e) => <View key={e.key + 'r'} accessible style={{ backgroundColor: '#fff', borderRadius: 12, padding: 12 }}><Txt s={15} w={600}>{clock(e.who === p.id ? e.start : e.end || e.start)}</Txt><Txt s={18} w={700} l={1.15}>{e.who === p.id ? (going(e, all).taken.length ? `Take ${takenName(s, e)} to ${e.title.toLowerCase()}` : e.title) : `Collect ${takenName(s, e)}`}</Txt></View>)}
            {!mine.length && !runs.length ? <Txt w={500}>Nothing planned</Txt> : null}
            {jobs.length ? <View style={{ backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 2 }}>{jobs.map((c) => { const d = s.t.chore_done[`${c.id}-${today}`], on = !!d && !d.deleted; return <Tick key={c.id} t={c.t} on={on} onPress={() => tickChore(c.id, p.id, today, !on)} />; })}</View> : null}
          </View>); })}
      </ScrollView>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {s.settings.mods.meals && meal && !meal.deleted ? <View style={[row, { flexGrow: 1, flexBasis: 220, gap: 14, backgroundColor: T.fog, borderRadius: R, padding: 16 }]}><View style={[center, { width: 52, height: 52, borderRadius: 26, backgroundColor: '#fff' }]}><Icon n="eat" s={28} /></View><View><Txt s={15} w={600}>Tonight</Txt><H2 size={24}>{meal.t}</H2></View></View> : null}
        <View style={{ flexGrow: 2, flexBasis: 300, backgroundColor: T.fog, borderRadius: R, padding: 16, gap: 4 }}><Txt s={15} w={600}>Tomorrow, {dayName(plus(today, 1))}</Txt>{next.length ? next.map((e) => <Txt key={e.key} s={18} w={600}>{e.start ? clock(e.start) : 'All day'}  {e.title}{going(e, all).all.length ? `, ${forName(s, e)}` : ''}</Txt>) : <Txt s={18}>Nothing planned</Txt>}</View>
      </View>
    </ScrollView>
  );
}
