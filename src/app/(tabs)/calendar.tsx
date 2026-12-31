import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import type { Occ } from '../../core/types';
import { D, clock, dayLong, dayName, dayShort, diff, iso, mins, monday, monthName, plus } from '../../core/dates';
import { dayAxis } from '../../core/layout';
import { onDay } from '../../core/recur';
import { forIds } from '../../core/who';
import { occ, people, useLive, useStore } from '../../data/store';
import { R, T } from '../../ui/theme';
import { EventRow, Face, H1, Icon, IconBtn, Page, Seg, Tap, Txt, center, colorFor, row, whoLine } from '../../ui/kit';
import { openEvent } from '../../ui/open';

type View_ = 'day' | 'week' | 'month';
const num = (d: string) => Number(d.slice(8));
/** Events that overlap share the width. */
const slots = (list: Occ[], ax: ReturnType<typeof dayAxis>) => {
  const out = list.map((e) => { const top = ax.y(mins(e.start)); return { e, top, h: Math.max(44, ax.y(Math.max(mins(e.end), mins(e.start) + 15)) - top), k: 0, n: 1 }; });
  const hit = (a: (typeof out)[0], b: (typeof out)[0]) => a.top < b.top + b.h && b.top < a.top + a.h;
  out.forEach((x, i) => { const used = new Set(out.slice(0, i).filter((y) => hit(x, y)).map((y) => y.k)); while (used.has(x.k)) x.k++; });
  out.forEach((x) => { x.n = Math.max(...out.filter((y) => hit(x, y)).map((y) => y.k)) + 1; });
  return out;
};
export default function Calendar() {
  const s = useStore(), { today, busy } = useLive(), p = useLocalSearchParams<{ only?: string }>(), [v, setV] = useState<View_>('day'), [day, setDay] = useState(today), [off, setOff] = useState<string[]>([]);
  const all = people(s);
  useEffect(() => { if (p.only) { setOff(people(s).filter((x) => x.id !== p.only).map((x) => x.id)); setV('day'); setDay(today); } }, [p.only]);
  const month = day.slice(0, 7) + '-01', from = v === 'month' ? monday(month) : v === 'day' ? monday(day) : day;
  const nextMonth = (n: number) => { const d = D(month); d.setUTCMonth(d.getUTCMonth() + n); return iso(d); };
  const cells = v === 'month' ? Math.ceil((diff(from, nextMonth(1)) || 28) / 7) * 7 : 7, to = plus(from, cells - 1);
  const show = (e: Occ) => !off.length || [...forIds(e), e.who, e.back].some((id) => id === 'all' || (id && id !== 'car' && !off.includes(id)));
  const list = useMemo(() => occ(s, from, to), [s, from, to]).filter(show);
  const days = Array.from({ length: cells }, (_, k) => plus(from, k));
  const step = (n: number) => setDay(v === 'month' ? nextMonth(n) : plus(day, v === 'day' ? n : n * 7));
  const mine = onDay(list, day), timed = mine.filter((e) => e.start), ax = dayAxis(timed);
  const work = (d: string) => (off.includes(s.me) ? [] : busy.filter((b) => b.date === d));
  return (
    <Page tabs max={900}>
      <View style={[row, { paddingLeft: 4 }]}><H1 style={{ flex: 1 }}>{v === 'day' ? `${dayName(day)} ${num(day)}` : monthName(day)}</H1>{day !== today ? <Tap onPress={() => setDay(today)} style={[center, { height: 44, paddingHorizontal: 10 }]}><Txt s={15} w={700}>Today</Txt></Tap> : null}<IconBtn n="left" label="Earlier" onPress={() => step(-1)} /><IconBtn n="right" label="Later" onPress={() => step(1)} /></View>
      <Seg<View_> items={[{ k: 'day', t: 'Day' }, { k: 'week', t: 'Next 7 days' }, { k: 'month', t: 'Month' }]} value={v} onChange={setV} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{all.map((x) => { const on = !off.includes(x.id); return <Tap key={x.id} aria-pressed={on} accessibilityLabel={`Show ${x.name}`} onPress={() => setOff(on ? (all.length - off.length === 1 ? [] : [...off, x.id]) : off.filter((k) => k !== x.id))} style={[row, center, { flexGrow: 1, flexBasis: 78, minHeight: 46, gap: 4, borderRadius: R, backgroundColor: on ? x.color : T.fog, paddingHorizontal: 4 }]}><Face person={x} s={28} /><Txt s={14} w={700} numberOfLines={1} style={{ flexShrink: 1 }}>{x.name}</Txt></Tap>; })}</View>
      {v === 'day' ? <>
        <View style={row}>{days.map((d) => { const on = d === day; return <Tap key={d} aria-pressed={on} accessibilityLabel={dayLong(d)} onPress={() => setDay(d)} style={[center, { flex: 1, height: 64, borderRadius: R, backgroundColor: on ? T.ink : T.bg }]}><Txt s={13} w={600} c={on ? '#fff' : T.ink}>{dayName(d).slice(0, 3)}</Txt><Txt s={20} w={700} c={on ? '#fff' : T.ink}>{num(d)}</Txt></Tap>; })}</View>
        {mine.filter((e) => !e.start).map((e) => <EventRow key={e.key} e={e} onPress={() => openEvent(e)} />)}
        <View style={{ height: ax.height, marginTop: 10 }}>
          {ax.lines.map((l) => <View key={l.t + l.top} aria-hidden style={[row, { position: 'absolute', left: 0, right: 0, top: l.top - 9, height: 18, gap: 8 }]}><Txt s={13} w={500} c={T.sub} style={{ width: 42, textAlign: 'right' }}>{l.t}</Txt><View style={{ flex: 1, height: 1, backgroundColor: T.line }} /></View>)}
          <View style={{ position: 'absolute', left: 50, right: 0, top: 0, bottom: 0 }}>
            {ax.gaps.map((g) => <View key={g.top} style={[center, { position: 'absolute', left: 0, right: 0, top: g.top, height: 44, borderRadius: 10, backgroundColor: T.fog }]}><Txt s={15} w={500} c={T.sub}>{g.t}</Txt></View>)}
            {slots(timed, ax).map(({ e, top, h, k, n }) => <Tap key={e.key} accessibilityLabel={`${e.title}, ${clock(e.start)}, ${whoLine(s, e)}`} onPress={() => openEvent(e)} style={[row, { position: 'absolute', left: `${(100 / n) * k}%`, width: `${100 / n}%`, top, height: h, gap: 10, borderRadius: 12, borderWidth: 2, borderColor: T.bg, backgroundColor: colorFor(s.t.people, e), paddingHorizontal: 10, overflow: 'hidden', alignItems: h > 90 ? 'flex-start' : 'center', paddingTop: h > 90 ? 8 : 0 }]}>{n < 3 ? <Icon n={e.icon} s={22} /> : null}<View style={{ flex: 1 }}><Txt s={16} w={700} l={1.15} numberOfLines={1}>{e.title}</Txt><Txt s={13} w={500} l={1.2} numberOfLines={1}>{whoLine(s, e)}</Txt></View></Tap>)}
          </View>
        </View>
        {work(day).map((b) => <Txt key={b.start + b.end} s={14} c={T.sub}>Busy at work, {clock(b.start)} to {clock(b.end)}. Only you can see this.</Txt>)}
      </> : v === 'week' ? days.map((d) => { const x = onDay(list, d); return (
        <View key={d} style={{ flexDirection: 'row', gap: 10 }}><View style={{ width: 48, alignItems: 'center', paddingTop: 2 }}><Txt s={14} w={600} c={T.sub}>{dayName(d).slice(0, 3)}</Txt><Txt s={26} w={700} l={1.1}>{num(d)}</Txt></View>
          <View style={{ flex: 1, gap: 6 }}>{x.map((e) => <EventRow key={e.key} e={e} onPress={() => openEvent(e)} />)}{work(d).map((b) => <View key={b.start} style={[row, { minHeight: 48, borderRadius: 12, backgroundColor: T.fog, paddingHorizontal: 12, gap: 10 }]}><Icon n="work" s={22} /><Txt w={600} style={{ flex: 1 }}>Busy</Txt><Txt s={15} w={600}>{clock(b.start)}</Txt></View>)}{x.length || work(d).length ? null : <View style={{ minHeight: 50, justifyContent: 'center' }}><Txt c={T.sub}>Nothing planned</Txt></View>}</View></View>); })
      : <View style={{ gap: 5 }}>
        <View style={row}>{days.slice(0, 7).map((d) => <Txt key={d} s={13} w={600} c={T.sub} style={{ flex: 1, textAlign: 'center' }}>{dayName(d).slice(0, 3)}</Txt>)}</View>
        {Array.from({ length: cells / 7 }, (_, w) => <View key={w} style={{ flexDirection: 'row', gap: 5 }}>{days.slice(w * 7, w * 7 + 7).map((d) => { const x = onDay(list, d), on = d === today, inM = d.slice(0, 7) === day.slice(0, 7); return (
          <Tap key={d} accessibilityLabel={`${dayShort(d)}, ${x.length ? x.map((e) => e.title).join(', ') : 'nothing planned'}`} onPress={() => { setDay(d); setV('day'); }} style={{ flex: 1, height: 88, borderRadius: 12, backgroundColor: on ? T.ink : inM ? T.fog : T.bg, alignItems: 'center', paddingTop: 5, paddingHorizontal: 4, gap: 4 }}><Txt s={16} w={700} l={1.2} c={on ? '#fff' : inM ? T.ink : T.sub}>{num(d)}</Txt>{x.slice(0, x.length > 4 ? 3 : 4).map((e) => <View key={e.key} style={{ alignSelf: 'stretch', height: 9, borderRadius: 5, backgroundColor: colorFor(s.t.people, e) }} />)}{x.length > 4 ? <Txt s={11} w={700} l={1.1} c={on ? '#fff' : T.ink}>+{x.length - 3}</Txt> : null}</Tap>); })}</View>)}
      </View>}
    </Page>
  );
}
