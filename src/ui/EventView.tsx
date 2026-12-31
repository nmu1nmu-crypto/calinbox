import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Occ, Override, Who } from '../core/types';
import { clock, dayShort, when } from '../core/dates';
import { expand } from '../core/recur';
import { forIds, going, noDriver } from '../core/who';
import { adults, askLift, askable, asksFor, changeOcc, chatOn, deleteOcc, dropMessage, everybody, first, forName, isKid, label, log, people, put, rows, say, setDriver, stamp, tickNeed, uid, useStore } from '../data/store';
import { R, T, pale } from './theme';
import { Back, Btn, Card, Face, Faces, Field, H1, H2, Icon, IconBtn, Input, LinkBtn, Page, PickFor, PickWho, Sheet, Small, Tap, Tick, Txt, colorOf, paleFor, row } from './kit';
import { AskCard } from './AskCard';
import { Swipe } from './Swipe';
import { DateField } from './DateField';
import { REPEATS } from './ReviewForm';

/** One event. A full page on a phone, a panel beside the plan on a larger screen. */
export function EventView({ id, day, onClose: leave, panel }: { id: string; day: string; onClose: () => void; panel?: boolean }) {
  const s = useStore(), i = useSafeAreaInsets(), e = s.t.events[id];
  const [leg, setLeg] = useState<'' | 'who' | 'back'>(''), [edit, setEdit] = useState<Override | null>(null), [msg, setMsg] = useState(''), [ask, setAsk] = useState<'' | 'save' | 'delete'>('');
  // Found by its original date, so it is still here after being moved to another day.
  const at = e?.overrides?.[day]?.date || day, o: Occ | undefined = e && !e.deleted ? expand([e, ...rows(s, 'events').filter((x) => x.closed && x.id !== id)], at, at).find((x) => x.id === id && x.day === day) || expand([e], e.date, e.date).find((x) => x.id === id) : undefined;
  if (!o) return <Page><H1>This event was removed</H1><Btn t="Back" onPress={leave} /></Page>;
  const c = paleFor(s.t.people, o, T.everyone), g = going(o, people(s)), many = o.repeat !== 'none', chat = chatOn(s, id, o.day);
  const lifts = g.alone || !!o.who;
  const child = isKid(s), helpers = askable(s), asked = (['who', 'back'] as const).flatMap((l) => (o[l] ? [] : asksFor(s, o, l).filter((a) => a.state !== 'yes')));
  const send = () => { const t = msg.trim(); if (!t) return; put('messages', [{ id: uid(), eventId: id, day: o.day, personId: s.me, t, at: stamp() }]); setMsg(''); };
  const save = (every: boolean) => {
    if (!edit) return; const before = s.t.events[id], p = { ...edit }; if (every) delete p.date;
    const now = { kid: p.kid ?? o.kid, also: p.also };
    if (forIds(now).join() === forIds(o).join()) { delete p.kid; delete p.also; } else if (noDriver(now, people(s))) { p.who = ''; p.back = ''; }
    changeOcc(o, p, every); const moved = (p.date && p.date !== o.date) || (p.start !== undefined && p.start !== o.start);
    log(moved ? `${first(s, s.me)} moved ${o.title}` : `${first(s, s.me)} changed ${o.title}`, `${dayShort(p.date || o.date)}${p.start || o.start ? ' at ' + clock(p.start || o.start) : ''}, was ${when(o)}`);
    say(every ? 'Every date changed' : 'Saved', () => put('events', [before])); setEdit(null); setAsk('');
  };
  const bad = !!edit && (!edit.title?.trim() || (!!o.start && (!edit.end || !edit.start || edit.end <= edit.start)));
  const map = () => void Linking.openURL(Platform.OS === 'ios' ? `http://maps.apple.com/?q=${encodeURIComponent(o.place)}` : Platform.OS === 'android' ? `geo:0,0?q=${encodeURIComponent(o.place)}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.place)}`).catch(() => say('No maps app found.'));
  const lift = (l: 'who' | 'back', t: string) => { const w = o[l]; return <Tap accessibilityLabel={`${t}: ${w ? label(s, w) : 'choose'}`} onPress={() => setLeg(l)} style={[row, { flex: 1, minHeight: 74, gap: 10, borderRadius: R, backgroundColor: s.t.people[w] ? pale(colorOf(s.t.people, w)) : T.fog, padding: 12 }]}><Face id={w} s={48} /><View style={{ flex: 1 }}><Txt s={14}>{t}</Txt><Txt s={18} w={700} numberOfLines={1}>{w ? label(s, w) : 'Choose'}</Txt></View></Tap>; };
  return (
    <View style={{ flex: 1 }}>
      <Page tabs={panel} pad={0} foot={<View style={[row, { gap: 8 }]}><Input value={msg} onChangeText={setMsg} onSubmitEditing={send} submitBehavior="submit" accessibilityLabel="Message the family" placeholder="Message the family…" style={{ flex: 1, minWidth: 0 }} /><Tap accessibilityLabel="Send" onPress={send} style={{ width: 54, height: 52, borderRadius: R, backgroundColor: T.ink, alignItems: 'center', justifyContent: 'center' }}><Icon n="send" c="#fff" /></Tap></View>}>
        <View style={{ backgroundColor: c, borderBottomLeftRadius: R, borderBottomRightRadius: R, marginTop: -(Math.max(i.top, 12) + 8), paddingTop: Math.max(i.top, 12) + 4, paddingHorizontal: 20, paddingBottom: 22, gap: 8, overflow: 'hidden' }}>
          <View aria-hidden style={{ position: 'absolute', right: -14, bottom: 20, opacity: 0.25 }}><Icon n={o.icon} s={130} /></View>
          <View style={[row, { justifyContent: 'space-between' }]}>{panel ? <IconBtn n="x" label="Close" onPress={leave} style={{ marginLeft: -10 }} /> : <Back onPress={leave} />}<LinkBtn t="Edit" onPress={() => setEdit({ title: o.title, date: o.date, start: o.start, end: o.end, place: o.place, kid: o.kid, also: o.also || [] })} /></View>
          <H1 size={38}>{o.title}</H1><Txt s={18} w={600}>{when(o)}</Txt>
          <View style={[row, { gap: 8 }]} accessible accessibilityLabel={`For ${forName(s, o)}`}><Faces e={o} s={34} max={5} /><Txt w={600} style={{ flex: 1 }}>{forName(s, o)}</Txt></View>
          <View style={[row, { gap: 8, flexWrap: 'wrap' }]}>{o.place ? <Tap accessibilityLabel={`Open ${o.place} in maps`} onPress={map} style={[row, { gap: 8, minHeight: 46, borderRadius: R, backgroundColor: '#fff', paddingHorizontal: 16 }]}><Icon n="pin" s={20} /><Txt w={600}>{o.place}</Txt></Tap> : null}{many ? <Txt s={14} w={600}>{REPEATS.find((r) => r.k === o.repeat)?.t}</Txt> : null}</View>
        </View>
        <View style={{ paddingHorizontal: 18, gap: 14 }}>
          {lifts ? <View style={[row, { gap: 10 }]}>{lift('who', 'Taking')}{lift('back', 'Bringing back')}</View> : null}
          {asked.filter((a) => a.to === s.me && a.state === 'open').map((a) => <AskCard key={a.id} a={a} o={o} />)}
          {asked.filter((a) => a.to !== s.me || a.state === 'no').map((a) => <View key={a.id} style={[row, { gap: 10 }]}><Face id={a.to} s={30} /><Txt s={15} w={500} style={{ flex: 1 }}>{a.state === 'no' ? `${label(s, a.to)} can’t ${a.leg === 'who' ? 'take' : 'collect'} them` : `Waiting for ${label(s, a.to)} to say if they can ${a.leg === 'who' ? 'take' : 'collect'} them`}</Txt></View>)}
          {o.needs.length ? <><H2>Bring</H2><Card style={{ paddingVertical: 6 }}>{o.needs.map((n) => <Tick key={n.t} t={n.t} on={n.on} onPress={() => tickNeed(o, n.t)} />)}</Card></> : null}
          <View style={[row, { justifyContent: 'space-between', gap: 8 }]}><H2>Family chat</H2>{child ? null : <LinkBtn t="Private message" onPress={() => router.push('/messages')} />}</View>
          {chat.length ? chat.map((m) => { const mine = m.personId === s.me; return <Swipe key={m.id} t={mine ? 'Delete' : 'Hide'} label={`${first(s, m.personId)}: ${m.t}`} onPress={() => dropMessage(m)}><View style={{ flexDirection: mine ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: 8 }}><Face id={m.personId} s={34} /><View style={{ maxWidth: '78%', borderRadius: R, backgroundColor: pale(colorOf(s.t.people, m.personId)), paddingVertical: 10, paddingHorizontal: 15 }}><Txt>{m.t}</Txt></View></View></Swipe>; }) : <Txt c={T.sub}>Sort out who’s doing what here, so it stays with the event. Everyone in your family can see this.</Txt>}
          {chat.length ? <Txt s={13} c={T.sub}>Swipe left on your own message to delete it for everyone, or on someone else’s to hide it from you.</Txt> : null}
        </View>
      </Page>
      <Sheet open={!!leg} onClose={() => setLeg('')} title={child ? 'Who would you like to ask?' : leg === 'back' ? 'Who’s bringing them back?' : 'Who’s taking them?'}>
        {child ? null : <PickWho ids={[...adults(s).map((p) => p.id), 'car'] as Who[]} value={leg ? o[leg] : ''} onChange={(w) => { if (leg) setDriver(o, leg, w); setLeg(''); }} />}
        {helpers.length && leg && !o[leg] ? <>{child ? null : <Txt s={15} c={T.sub}>Not sure they’re free? Ask, and they can answer yes or no.</Txt>}<View style={[row, { gap: 8, flexWrap: 'wrap' }]}>{helpers.map((p) => <Small key={p.id} tone="fog" icon="chat" t={`Ask ${label(s, p.id)}`} onPress={() => { askLift(o, leg, p.id); setLeg(''); }} />)}</View></> : null}
        {child && !helpers.length ? <Txt c={T.sub}>None of the grown-ups have joined yet.</Txt> : null}{child && leg && o[leg] ? <Txt>{label(s, o[leg])} is already down for this. Send a message below if it needs to change.</Txt> : null}
        {!child && leg && o[leg] ? <LinkBtn t="Nobody yet" onPress={() => { setDriver(o, leg, ''); setLeg(''); }} /> : null}
      </Sheet>
      <Sheet open={!!edit} onClose={() => { setEdit(null); setAsk(''); }} title={ask === 'delete' ? 'Remove which dates?' : ask === 'save' ? 'Change which dates?' : 'Edit event'}>
        {edit && ask ? <>
          <Btn t={`Just ${dayShort(o.date)}`} onPress={() => { if (ask === 'save') save(false); else { deleteOcc(o, false); leave(); } }} />
          <Btn tone="fog" t="Every date" onPress={() => { if (ask === 'save') save(true); else { deleteOcc(o, true); leave(); } }} />
          {ask === 'save' && edit.date !== o.date ? <Txt s={14} c={T.sub}>Moving to a new day only changes this one date.</Txt> : null}
        </> : edit ? <>
          <Field label="Event"><Input value={edit.title} onChangeText={(title) => setEdit({ ...edit, title })} /></Field>
          <Field label="Date"><DateField label="Date" mode="date" value={edit.date || ''} onChange={(date) => setEdit({ ...edit, date })} /></Field>
          {o.start ? <View style={{ flexDirection: 'row', gap: 10 }}><Field label="Starts" style={{ flex: 1 }}><DateField label="Starts" mode="time" value={edit.start || ''} onChange={(start) => setEdit({ ...edit, start })} /></Field><Field label="Ends" style={{ flex: 1 }}><DateField label="Ends" mode="time" value={edit.end || ''} missing={bad} onChange={(end) => setEdit({ ...edit, end })} /></Field></View> : null}
          <Field label="Who’s it for?"><PickFor ids={everybody(s)} value={{ kid: edit.kid ?? o.kid, also: edit.also }} onChange={(f) => setEdit({ ...edit, ...f })} /></Field>
          <Field label="Place"><Input value={edit.place} onChangeText={(place) => setEdit({ ...edit, place })} /></Field>
          <Btn t="Save" disabled={bad} onPress={() => (many ? setAsk('save') : save(false))} />
          <View style={{ alignItems: 'center' }}><LinkBtn t="Remove event" c={T.red} onPress={() => { if (many) setAsk('delete'); else { deleteOcc(o, true); leave(); } }} /></View>
        </> : null}
      </Sheet>
    </View>
  );
}
