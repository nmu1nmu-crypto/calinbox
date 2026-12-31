import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, View, useWindowDimensions } from 'react-native';
import { clock, dayLong, plus } from '../../core/dates';
import { columns, lanes } from '../../core/layout';
import { liftsToSort } from '../../core/clash';
import { onDay } from '../../core/recur';
import { askLift, clearNews, news, askable, asksForMe, isKid, label, occ, packFor, people, say, set, setDriver, setLive, stamp, takenName, tickNeed, unread, useLive, useStore } from '../../data/store';
import { deleteEverything, registerPhone } from '../../data/remote';
import { allowAlerts } from '../../platform/alerts';
import { R, T, pale } from '../../ui/theme';
import { openEvent } from '../../ui/open';
import { AskCard } from '../../ui/AskCard';
import { Swipe } from '../../ui/Swipe';
import { Card, EventRow, Face, Faces, H1, H2, Icon, IconBtn, LinkBtn, Page, Sheet, Small, Tap, Tick, Txt, center, colorOf, row } from '../../ui/kit';

/** Without alerts nobody hears about a change or a lift question, so this stays until the person chooses. */
const AlertCard = ({ state }: { state: 'ask' | 'off' }) => {
  const on = async () => { if (state === 'off') { void Linking.openSettings(); return; } const yes = await allowAlerts(); setLive({ alerts: yes ? 'on' : 'off' }); if (yes) { say('Alerts are on'); void registerPhone(); } };
  return <View role="article" style={{ marginHorizontal: 16, borderRadius: R, backgroundColor: T.tint, padding: 16, gap: 12 }}><View><H2>Alerts are off on this device</H2><Txt s={15}>{state === 'off' ? 'You won’t hear when a plan changes or someone asks you for a lift. Turn on notifications in your phone’s settings.' : 'Turn them on to hear when a plan changes or someone asks you for a lift.'}</Txt></View><View style={[row, { gap: 8 }]}><Small tone="white" t="Not now" onPress={() => set({ noAlerts: true })} style={{ flex: 1 }} /><Small t={state === 'off' ? 'Open settings' : 'Turn on'} onPress={() => void on()} style={{ flex: 1 }} /></View></View>;
};

/** People have mistaken the sample for their own plan, so it says what it is on the first screen. */
const SampleCard = () => (
  <View role="article" style={{ marginHorizontal: 16, borderRadius: R, backgroundColor: T.fog, padding: 16, gap: 12 }}><View><H2>This is a made-up family</H2><Txt s={15}>Have a look around. Sign in or set up your own family to see your real plan.</Txt></View><Small t="Use my own family" onPress={() => void deleteEverything().then(() => { router.dismissAll?.(); router.replace('/welcome'); })} /></View>
);

export default function Today() {
  const s = useStore(), { today, alerts } = useLive(), win = useWindowDimensions().width, wide = win >= 900, [w, setW] = useState(0), [open, setOpen] = useState(false);
  const all = people(s), list = useMemo(() => onDay(occ(s, today, today), today), [s, today]);
  const cols = columns(list, all, 5);
  const L = lanes(list, cols), n1 = Math.max(1, cols.length), cw = Math.max(0, (w || Math.min(win, 1200) * (wide ? 0.6 : 1) - 20) - 38) / n1;
  // Plans are placed by share of the row, so they show even before the row has been measured
  const share = (k: number) => `${(100 * k) / n1}%` as const;
  const lifts = liftsToSort(list, all), whole = list.filter((e) => !e.start), pack = packFor(s, today, new Date().getHours());
  const tomorrow = useMemo(() => onDay(occ(s, plus(today, 1), plus(today, 1)), plus(today, 1)), [s, today]);
  const act = news(s).slice(0, 30), unseen = act.filter((a) => a.at > s.seenChanges && a.personId !== s.me).length;
  const brief = lifts.length ? (lifts.length === 1 ? 'One lift to sort, then you’re set' : `${lifts.length} lifts to sort today`) : list.length ? 'You’re all set for today' : 'Nothing planned today';
  const asked = asksForMe(s, today), kid = isKid(s), choose = (a: (typeof L.asks)[number]) => (!kid ? setDriver(a.occ, 'who', a.person.id) : askable(s).some((p) => p.id === a.person.id) ? askLift(a.occ, 'who', a.person.id) : say(`${label(s, a.person.id)} hasn’t joined yet`));
  const n = s.inbox.length, dm = unread(s), me = s.t.people[s.me];
  return (
    <View style={{ flex: 1 }}>
      <Page tabs pad={0} max={1200}>
        <View style={{ paddingLeft: 20, paddingRight: 10 }}>
          <View style={row}><Txt w={600} style={{ flex: 1 }}>{dayLong(today)}</Txt>
            {kid ? null : <IconBtn n="chat" label={dm ? `Private messages, ${dm} new` : 'Private messages'} onPress={() => router.push('/messages')}>{dm ? <View style={{ position: 'absolute', right: 9, top: 8, width: 12, height: 12, borderRadius: 6, backgroundColor: T.red, borderWidth: 2, borderColor: T.bg }} /> : null}</IconBtn>}
            <IconBtn n="bell" label={unseen ? `What’s changed, ${unseen} new` : 'What’s changed'} onPress={() => setOpen(true)}>{unseen ? <View style={{ position: 'absolute', right: 9, top: 8, width: 12, height: 12, borderRadius: 6, backgroundColor: T.red, borderWidth: 2, borderColor: T.bg }} /> : null}</IconBtn>
            <Tap accessibilityLabel="Settings" onPress={() => router.push('/settings')} style={[center, { width: 48, height: 48 }]}><Face person={me} s={36} /></Tap></View>
          <H1 style={{ paddingTop: 4, paddingRight: 20 }}>{brief}</H1>
        </View>
        <View style={wide ? { flexDirection: 'row', gap: 8, alignItems: 'flex-start' } : { gap: 14 }}><View style={wide ? { flex: 3, gap: 14 } : { gap: 14 }}>
        {s.mode === 'sample' ? <SampleCard /> : null}
        {asked.length ? <View style={{ paddingHorizontal: 16, gap: 10 }}>{asked.map(({ a, o }) => <AskCard key={a.id} a={a} o={o} onOpen={() => openEvent(o)} />)}</View> : null}
        {alerts !== 'on' && s.mode === 'account' && !s.noAlerts ? <AlertCard state={alerts} /> : null}
        {whole.length ? <View style={{ paddingHorizontal: 16, gap: 6 }}>{whole.map((e) => <EventRow key={e.key} e={e} onPress={() => openEvent(e)} />)}</View> : null}
        <View style={{ paddingLeft: 8, paddingRight: 12 }} onLayout={(e) => setW(e.nativeEvent.layout.width - 20)}>
          <View style={{ flexDirection: 'row', paddingLeft: 38 }}>{cols.map((p) => <Tap key={p.id} accessibilityLabel={`${p.name}’s day`} onPress={() => router.navigate({ pathname: '/calendar', params: { only: p.id } })} style={{ flex: 1, alignItems: 'center', gap: 5, paddingTop: 4, paddingBottom: 8 }}><Face person={p} s={44} /><Txt s={14} w={700} numberOfLines={1}>{p.name}</Txt></Tap>)}</View>
          <View style={{ height: L.height, marginTop: 8 }}>
            {L.lines.map((h) => <View key={h.t + h.top} aria-hidden style={[row, { position: 'absolute', left: 0, right: 0, top: h.top - 9, height: 18, gap: 6 }]}><Txt s={12} w={500} c={T.sub} style={{ width: 38, marginLeft: -6, textAlign: 'right' }}>{h.t}</Txt><View style={{ flex: 1, height: 1, backgroundColor: T.line }} /></View>)}
            <View style={{ position: 'absolute', left: 38, right: 0, top: 0, bottom: 0 }}>
              {L.gaps.map((g) => <View key={g.top} style={[center, { position: 'absolute', left: 2, right: 2, top: g.top, height: 44, borderRadius: 10, backgroundColor: T.fog }]}><Txt s={14} w={500} c={T.sub}>{g.t}</Txt></View>)}
              {L.blocks.map((b) => { const slot = (cw * b.span) / b.slots, tight = slot < 74, two = b.t.includes(' ') && (tight || b.h > 58); return <Tap key={b.key} accessibilityLabel={`${b.t}, ${b.sub}${b.color !== 'all' ? ', ' + label(s, b.color) : ''}`} onPress={() => openEvent(b.occ)} style={{ position: 'absolute', left: share(b.col + (b.slot * b.span) / b.slots), width: share(b.span / b.slots), top: b.top, height: b.h, borderWidth: 2, borderColor: T.bg, borderRadius: 12, backgroundColor: colorOf(s.t.people, b.color), paddingHorizontal: tight ? 2 : 6, paddingTop: 3, overflow: 'hidden' }}><Txt s={tight ? 11 : 13} w={700} l={1.2} numberOfLines={two ? 2 : 1}>{b.t}</Txt>{two && b.h <= 50 ? null : <Txt s={tight ? 11 : 12} w={500} l={1.2} numberOfLines={1}>{b.sub}</Txt>}</Tap>; })}
              {L.asks.map((a) => <Tap key={a.key} accessibilityLabel={`${kid ? 'Ask if ' : ''}${label(s, a.person.id)} ${kid ? 'can take' : 'takes'} ${takenName(s, a.occ)} to ${a.occ.title} at ${clock(a.occ.start)}`} onPress={() => choose(a)} style={[center, { position: 'absolute', left: share(a.col), width: share(1), top: a.top + 1, height: a.h - 2, borderWidth: 2, borderStyle: 'dashed', borderColor: T.ink, borderRadius: 12, backgroundColor: T.bg }]}><Txt s={15} w={700} numberOfLines={1}>{label(s, a.person.id)}?</Txt></Tap>)}
            </View>
          </View>
        </View>
        </View><View style={[{ paddingHorizontal: 16, gap: 14 }, wide ? { flex: 2 } : null]}>
          {lifts.length ? <Txt s={15} c={T.sub}>Tap a dashed box to {kid ? 'ask someone to take' : 'choose who takes'} {lifts.length === 1 ? `${takenName(s, lifts[0])} to ${lifts[0].title.toLowerCase()} at ${clock(lifts[0].start)}` : 'them'}.</Txt> : null}
          {n ? <Tap onPress={() => router.navigate('/inbox')} style={[row, { gap: 12, minHeight: 60, borderRadius: R, backgroundColor: T.ink, paddingHorizontal: 16 }]}><Icon n="inbox" c="#fff" /><Txt s={17} w={700} c="#fff" style={{ flex: 1 }}>{n} to check in your inbox</Txt><Icon n="right" s={22} c="#fff" /></Tap> : null}
          {pack.items.length ? <View><H2 style={{ padding: 4, paddingBottom: 8 }}>{pack.title}</H2><Card style={{ paddingVertical: 6, paddingHorizontal: 16 }}>{pack.items.map(({ o, n: x }) => <Tick key={o.key + x.t} t={x.t} sub={o.title} on={x.on} onPress={() => tickNeed(o, x.t)} right={<Faces e={o} s={30} />} />)}</Card></View> : null}
          {tomorrow.length ? <View style={{ gap: 6 }}><H2 style={{ padding: 4, paddingBottom: 2 }}>Tomorrow</H2>{tomorrow.map((e) => <EventRow key={e.key} e={e} onPress={() => openEvent(e)} />)}</View> : null}
        </View></View>
      </Page>
      <Sheet open={open} onClose={() => { setOpen(false); set({ seenChanges: stamp() }); }} title="What’s changed">
        {act.length ? <>{act.map((a) => <Swipe key={a.id} t="Clear" label={`${a.t}, ${a.d}`} onPress={() => clearNews(a.id)}><View style={[row, { gap: 12, borderRadius: R, backgroundColor: pale(colorOf(s.t.people, a.personId)), padding: 12 }]}><Face id={a.personId} s={42} /><View style={{ flex: 1 }}><Txt w={600}>{a.t}</Txt><Txt s={14} w={500}>{a.d}</Txt></View></View></Swipe>)}<View style={[row, { gap: 12 }]}><Txt s={14} c={T.sub} style={{ flex: 1 }}>Swipe left to clear one. This only clears your own list.</Txt><LinkBtn t="Clear all" onPress={() => clearNews()} /></View></> : <Txt c={T.sub}>When someone moves a plan or takes on a lift, it shows here.</Txt>}
      </Sheet>
    </View>
  );
}
