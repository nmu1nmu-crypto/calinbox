import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { CalEvent } from '../../core/types';
import { clock, dayLong, localToday, plus } from '../../core/dates';
import { expand, onDay } from '../../core/recur';
import { going } from '../../core/who';
import { hasServer, sitterPlan } from '../../data/remote';
import { R, T, pale } from '../../ui/theme';
import { H1, H2, Page, Txt, Wordmark, center, row } from '../../ui/kit';

interface P { id: string; initial: string; color: string; kind: string; label: string }
/** What a sitter sees in a browser: today and the next few days, with initials only. */
export default function SitterPage() {
  const { token } = useLocalSearchParams<{ token: string }>(), [got, setGot] = useState<{ people: P[]; events: CalEvent[]; expires_at?: string } | null | undefined>(undefined);
  useEffect(() => { if (!hasServer) { setGot(null); return; } sitterPlan(token).then((x) => setGot(x || null)).catch(() => setGot(null)); }, [token]);
  if (got === undefined) return <Page><Txt>Opening the plan…</Txt></Page>;
  if (!got) return <Page><Wordmark /><H1>This link has stopped working</H1><Txt>Ask the family to send a new one.</Txt></Page>;
  const today = localToday(), all = expand(got.events, today, plus(today, 6)), who = (id: string) => got.people.find((p) => p.id === id), say = (id: string) => (id === 'car' ? 'Carpool' : who(id)?.label || who(id)?.initial || '');
  return (
    <Page><Wordmark s={20} /><H1>The family plan</H1>
      {Array.from({ length: 7 }, (_, k) => plus(today, k)).map((d) => ({ d, x: onDay(all, d) })).filter(({ d, x }) => x.length || d === today).map(({ d, x }) => (
        <View key={d} style={{ gap: 8 }}><H2>{d === today ? 'Today' : dayLong(d)}</H2>{x.length ? x.map((e) => { const g = going(e, got.people as (P & { kind: 'adult' | 'child' | 'pet' })[]), p = g.all[0], many = g.all.length > 1; return (
          <View key={e.key} style={{ flexDirection: 'row', gap: 12, borderRadius: R, backgroundColor: p && !many ? pale(p.color) : T.fog, padding: 14 }}><View style={{ gap: 4 }}>{(p ? g.all : [null]).map((x) => <View key={x?.id || 'all'} style={[center, { width: 42, height: 42, borderRadius: 21, backgroundColor: x?.color || T.everyone }]}><Txt s={18} w={700}>{x?.initial || 'All'}</Txt></View>)}</View>
            <View style={{ flex: 1, gap: 2 }}><View style={row}><Txt s={18} w={700} style={{ flex: 1 }}>{e.title}</Txt><Txt w={600}>{e.start ? clock(e.start) + (e.end ? ' to ' + clock(e.end) : '') : 'All day'}</Txt></View>{e.place ? <Txt>{e.place}</Txt> : null}{g.taken.length && (e.who || e.back) ? <Txt s={15}>{[e.who && `${say(e.who)} taking`, e.back && `${say(e.back)} bringing back`].filter(Boolean).join(', ')}</Txt> : null}{e.needs.length ? <Txt s={15} w={600}>Bring: {e.needs.map((n) => n.t).join(', ')}</Txt> : null}</View></View>); }) : <Txt c={T.sub}>Nothing planned</Txt>}</View>))}
    </Page>
  );
}
