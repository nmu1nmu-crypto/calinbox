import { router } from 'expo-router';
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { when } from '../../core/dates';
import { warnFor } from '../../core/clash';
import { approve, discard, label, matchCancelled, occ, people, ready, useLive, useStore } from '../../data/store';
import { R, T, pale } from '../../ui/theme';
import { ReviewForm } from '../../ui/ReviewForm';
import { Btn, Face, H1, H2, Icon, Page, Small, Txt, Warn, center, colorOf, row } from '../../ui/kit';

export default function Inbox() {
  const s = useStore(), { reading, busy } = useLive(), n = s.inbox.length, all = people(s), wide = useWindowDimensions().width >= 760, [pick, setPick] = useState(''), cur = s.inbox.find((x) => x.id === pick) || s.inbox[0];
  const edit = (id: string) => (wide ? setPick(id) : router.push(`/review/${id}`));
  const list = (
    <Page tabs>
      <View style={{ paddingHorizontal: 4 }}><H1>Inbox</H1><Txt c={T.sub}>{n ? `${n} new ${n === 1 ? 'event' : 'events'} from things you shared` : 'Nothing waiting'}</Txt></View>
      {s.settings.ai ? null : <View style={{ backgroundColor: T.tint, borderRadius: R, padding: 18, gap: 8 }}><Txt w={700}>Reading is off</Txt><Txt>You can still type events in.</Txt><Small t="Turn on" onPress={() => router.push('/consent')} style={{ alignSelf: 'flex-start' }} /></View>}
      {reading ? <View role="status" style={[row, { gap: 14, backgroundColor: T.tint, borderRadius: R, padding: 18 }]}><View style={[center, { width: 48, height: 48, borderRadius: R, backgroundColor: T.ink }]}><Icon n="spark" c="#fff" /></View><View style={{ flex: 1 }}><Txt w={700}>Reading what you shared…</Txt><Txt s={14}>Looking for dates, places and what to bring</Txt></View></View> : null}
      {s.inbox.map((i) => {
        const ok = ready(i), warn = i.cancelled ? '' : warnFor(i, i.date ? occ(s, i.date, i.date) : [], busy, all, { fromMail: i.src.startsWith('Email') }), hit = i.cancelled ? matchCancelled(s, i) : undefined, ask = i.notes.length > 0;
        const kid = s.t.people[i.kid];
        return (
          <View key={i.id} role="article" style={{ backgroundColor: T.fog, borderRadius: R, overflow: 'hidden', ...(wide && cur?.id === i.id ? { outlineWidth: 2, outlineColor: T.ink, outlineOffset: 2, outlineStyle: 'solid' as const } : {}) }}>
            <View style={{ backgroundColor: kid ? pale(colorOf(s.t.people, i.kid)) : T.everyone, paddingVertical: 16, paddingHorizontal: 18, flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}><Txt s={13} w={600}>{i.src}</Txt><H2 size={24} style={{ marginTop: 4, marginBottom: 6 }}>{i.title || 'New event'}</H2><Txt s={15} w={600}>{when(i)}</Txt>{i.place ? <Txt s={15} w={500}>{i.place}</Txt> : null}</View>
              <View style={[center, { width: 60, height: 60, borderRadius: R, backgroundColor: '#fff' }]}><Icon n={i.icon} s={34} /></View>
            </View>
            <View style={{ padding: 16, paddingTop: 14, gap: 12 }}>
              {i.needs.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{i.needs.map((x) => <View key={x.t} style={{ backgroundColor: '#fff', borderRadius: 99, paddingVertical: 6, paddingHorizontal: 13 }}><Txt s={14} w={600}>{x.t}</Txt></View>)}</View> : null}
              {i.cancelled ? <Warn t={hit ? `This looks like a cancellation. Approving removes “${hit.title}” that day.` : 'This looks like a cancellation, but it isn’t in your plan. You can discard it.'} /> : null}
              {i.notes.map((x) => <Warn key={x} t={x} />)}{warn ? <Warn t={warn} /> : null}
              <View style={[row, { gap: 8, flexWrap: 'wrap' }]}><View style={[row, { gap: 8, flexGrow: 1 }]}><Face id={i.kid} s={34} /><Txt w={600}>{label(s, i.kid)}</Txt></View>
                {ok && !(i.cancelled && !hit) ? <><Small tone="white" t="Edit" onPress={() => edit(i.id)} /><Small tone={ask ? 'white' : 'ink'} t="Approve" onPress={() => approve(i.id)} /></> : i.cancelled ? <Small t="Discard" onPress={() => discard(i.id)} /> : <Small t="Check details" onPress={() => edit(i.id)} />}</View>
            </View>
          </View>
        );
      })}
      {!n && !reading ? <View style={[center, { flex: 1, gap: 12, paddingVertical: 60 }]}><View style={[center, { width: 120, height: 120, borderRadius: R, backgroundColor: T.tint }]}><Icon n="check" s={64} /></View><H2 size={26}>All caught up</H2><Txt c={T.sub} style={{ textAlign: 'center', maxWidth: 270 }}>New messages, photos and emails land here first.</Txt><Btn tone="fog" t="Ways to add" onPress={() => router.push('/sources')} /></View> : null}
    </Page>
  );
  if (!wide || !cur) return list;
  return <View style={{ flex: 1, flexDirection: 'row' }}><View style={{ flex: 1.1 }}>{list}</View><View style={{ flex: 1, borderLeftWidth: 1, borderLeftColor: T.line }}><ReviewForm key={cur.id} panel id={cur.id} onClose={() => setPick('')} /></View></View>;
}
