import { useState } from 'react';
import { Image, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { InboxItem, Repeat, Who } from '../core/types';
import { warnFor } from '../core/clash';
import { applyNote, iconFor } from '../core/parse';
import { adults, approve, discard, kids, matchCancelled, occ, patchItem, people, pets, ready, useLive, useStore } from '../data/store';
import { R, T, pale } from './theme';
import { Btn, Card, Field, H1, IconBtn, Input, LinkBtn, Page, PickWho, Small, Toggle, Txt, Warn, row } from './kit';
import { DateField } from './DateField';

export const REPEATS: { k: Repeat; t: string }[] = [{ k: 'none', t: 'Once' }, { k: 'weekly', t: 'Every week' }, { k: 'term', t: 'Weekly in term time' }, { k: 'fortnight', t: 'Every 2 weeks' }, { k: 'quarter', t: 'Every 3 months' }];
/** Checking one event before it joins the plan. Every change is saved as it is made, so folding or turning the screen loses nothing. */
export function ReviewForm({ id, onClose: leave, panel }: { id: string; onClose: () => void; panel?: boolean }) {
  const s = useStore(), { busy, today } = useLive(), i = s.inbox.find((x) => x.id === id), inset = useSafeAreaInsets();
  const [note, setNote] = useState(''), [said, setSaid] = useState(''), [need, setNeed] = useState('');
  if (!i) return <Page><H1>All done</H1><Btn t="Back to inbox" onPress={leave} /></Page>;
  const up = (p: Partial<InboxItem>) => patchItem(i.id, p), ok = ready(i), kid = s.t.people[i.kid], c = kid ? pale(kid.color) : T.everyone;
  const warn = i.cancelled ? '' : warnFor(i, i.date ? occ(s, i.date, i.date) : [], busy, people(s), { fromMail: i.src.startsWith('Email') });
  const fix = () => { const r = applyNote(i, note, { today, people: people(s) }); up(r.draft); setSaid(r.said); if (r.draft !== i) setNote(''); };
  const addNeed = () => { const t = need.trim(); if (t && !i.needs.some((n) => n.t.toLowerCase() === t.toLowerCase())) up({ needs: [...i.needs, { t, on: false }] }); setNeed(''); };
  const drivers: Who[] = [...adults(s).map((p) => p.id), 'car'];
  return (
    <Page pad={0} gap={16} head={null} foot={<><Btn t={i.cancelled ? 'Remove it from the plan' : ok ? 'Approve and add' : 'Fill in the missing details'} disabled={!ok || (i.cancelled && !matchCancelled(s, i))} onPress={() => { if (approve(i.id)) leave(); }} /><Txt s={13} c={T.sub} style={{ textAlign: 'center' }}>{s.settings.calendarId ? `Also goes to ${s.settings.calendars.find((c) => c.id === s.settings.calendarId)?.name || 'your calendar'}` : 'Everyone in your family will see it'}</Txt></>}>
      <View style={{ backgroundColor: c, borderBottomLeftRadius: R, borderBottomRightRadius: R, marginTop: -(Math.max(inset.top, 12) + 8), paddingTop: Math.max(inset.top, 12) + 4, paddingHorizontal: 18, paddingBottom: 20, gap: 10 }}>
        <View style={[row, { justifyContent: 'space-between' }]}>{panel ? <View /> : <IconBtn n="back" s={26} label="Back" onPress={leave} style={{ marginLeft: -10 }} />}<LinkBtn t="Discard" onPress={() => { discard(i.id); leave(); }} /></View>
        <H1>{i.reader === 'typed' ? 'New event' : 'Check this event'}</H1>
        {i.text || i.image ? <View style={{ backgroundColor: '#fff', borderRadius: R, paddingVertical: 12, paddingHorizontal: 16, gap: 6 }}><Txt s={13} w={600} c={T.sub}>{i.src}</Txt>{i.image ? <Image source={{ uri: i.image }} resizeMode="contain" accessibilityLabel="The picture you shared" style={{ width: '100%', height: 220, borderRadius: 8, backgroundColor: T.fog }} /> : null}{i.text && !i.image ? <Txt numberOfLines={12}>{i.text}</Txt> : null}</View> : null}
      </View>
      <View style={{ paddingHorizontal: 18, gap: 16 }}>
        {i.cancelled ? <Warn box t={matchCancelled(s, i) ? `This looks like a cancellation of “${matchCancelled(s, i)!.title}”.` : 'This looks like a cancellation, but nothing in your plan matches it.'} /> : null}
        {i.cancelled ? <LinkBtn t="It isn’t a cancellation" onPress={() => up({ cancelled: false })} /> : null}
        {i.notes.map((x) => <Warn key={x} box t={x} />)}{warn && !(i.reader === 'typed' && !ok) ? <Warn box t={warn} /> : null}
        {i.reader !== 'typed' ? <View style={{ backgroundColor: T.tint, borderRadius: R, padding: 16, gap: 8 }}><Txt w={600}>Something wrong? Just say so</Txt><View style={[row, { gap: 8 }]}><Input value={note} onChangeText={setNote} onSubmitEditing={fix} accessibilityLabel="What’s wrong" placeholder="It’s 5:30 not 5…" style={{ flex: 1, minWidth: 0, backgroundColor: '#fff' }} /><Small t="Fix it" onPress={fix} style={{ height: 52 }} /></View>{said ? <Txt role="status" s={14} w={500}>{said}</Txt> : null}</View> : null}
        <Field label="Event"><Input value={i.title} onChangeText={(title) => up({ title, icon: iconFor(title) })} style={i.title.trim() ? null : { backgroundColor: T.warnBg }} placeholder="What is it?" /></Field>
        <Field label="Date"><DateField label="Date" mode="date" value={i.date} missing={!i.date} onChange={(date) => up({ date, endDate: undefined, notes: i.notes.filter((x) => !/Check the date|already passed|find a date/.test(x)) })} /></Field>
        <Card><Toggle label="All day" on={i.allDay} last onPress={() => up({ allDay: !i.allDay })} /></Card>
        {i.allDay ? <Field label="Last day (if it’s more than one)"><DateField label="Last day" mode="date" value={i.endDate || i.date} onChange={(endDate) => up({ endDate: endDate > i.date ? endDate : undefined })} /></Field>
          : <View style={{ flexDirection: 'row', gap: 10 }}><Field label="Starts" style={{ flex: 1 }}><DateField label="Starts" mode="time" value={i.start} missing={!i.start} onChange={(start) => up({ start })} /></Field><Field label="Ends" style={{ flex: 1 }}><DateField label="Ends" mode="time" value={i.end} missing={!i.end || i.end <= i.start} onChange={(end) => up({ end })} /></Field></View>}
        <Field label="Who’s it for?"><PickWho h={76} ids={[...kids(s).map((p) => p.id), ...pets(s).map((p) => p.id), ...adults(s).map((p) => p.id), 'all']} value={i.kid} onChange={(k) => up({ kid: k, notes: i.notes.filter((x) => x !== 'Who is this for?') })} /></Field>
        {kid?.kind !== 'adult' ? <Field label="Who’s taking this?"><PickWho ids={drivers} value={i.who} onChange={(w) => up({ who: w === i.who ? '' : w })} /></Field> : null}
        <Field label="Place"><Input value={i.place} onChangeText={(place) => up({ place })} /></Field>
        <Field label="Repeats"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{REPEATS.map((r) => <Small key={r.k} t={r.t} tone={i.repeat === r.k ? 'ink' : 'fog'} onPress={() => up({ repeat: r.k })} />)}</View></Field>
        <View style={{ gap: 8 }}><Txt w={600}>Bring or do</Txt>
          {i.needs.length ? <Card style={{ paddingVertical: 4 }}>{i.needs.map((n) => <View key={n.t} style={[row, { minHeight: 50 }]}><Txt w={500} style={{ flex: 1 }}>{n.t}</Txt><IconBtn n="x" s={20} c={T.sub} label={`Remove ${n.t}`} onPress={() => up({ needs: i.needs.filter((x) => x !== n) })} style={{ marginRight: -12 }} /></View>)}</Card> : null}
          <View style={[row, { gap: 8 }]}><Input value={need} onChangeText={setNeed} onSubmitEditing={addNeed} accessibilityLabel="Something to bring" placeholder="Add something to bring" style={{ flex: 1, minWidth: 0 }} /><Small tone="fog" t="Add" onPress={addNeed} style={{ height: 52 }} /></View></View>
      </View>
    </Page>
  );
}
