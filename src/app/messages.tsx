import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { clock, dayShort } from '../core/dates';
import { chatWith, chatters, dropPrivate, isKid, label, seeChat, sendPrivate, unreadFrom, useLive, useStore } from '../data/store';
import { R, T, pale } from '../ui/theme';
import { Swipe } from '../ui/Swipe';
import { Back, Btn, Face, H1, Icon, Input, LinkBtn, Page, Tap, Txt, center, row } from '../ui/kit';

const local = (at: string) => { const d = new Date(at), z = (n: number) => String(n).padStart(2, '0'); return { day: `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`, time: `${z(d.getHours())}:${z(d.getMinutes())}` }; };

/** Private messages between two grown-ups. A list of people, then one conversation. */
export default function Messages() {
  const s = useStore(), { today, syncing } = useLive(), { to } = useLocalSearchParams<{ to?: string }>(), [t, setT] = useState('');
  const all = chatters(s), p = all.find((x) => x.id === to), list = p ? chatWith(s, p) : [], n = list.length;
  const when = (at: string) => { const x = local(at); return x.day === today ? clock(x.time) : dayShort(x.day); };
  useEffect(() => { if (p) seeChat(p); }, [p?.id, n]);
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/today'));
  if (isKid(s)) return <Page><Back onPress={leave} /><H1>Private messages are for grown-ups</H1><Txt>You can still message your family from any event.</Txt></Page>;
  if (p) {
    const send = () => { if (!t.trim()) return; sendPrivate(p, t.trim()); setT(''); };
    return (
      <Page foot={<View style={[row, { gap: 8 }]}><Input value={t} onChangeText={setT} maxLength={2000} onSubmitEditing={send} submitBehavior="submit" accessibilityLabel={`Message ${label(s, p.id)}`} placeholder={`Message ${label(s, p.id)}…`} style={{ flex: 1, minWidth: 0 }} /><Tap accessibilityLabel="Send" onPress={send} style={{ width: 54, height: 52, borderRadius: R, backgroundColor: T.ink, alignItems: 'center', justifyContent: 'center' }}><Icon n="send" c="#fff" /></Tap></View>}>
        <View style={[row, { gap: 10 }]}><Back onPress={leave} /><Face person={p} s={44} /><H1 style={{ flex: 1 }}>{label(s, p.id)}</H1></View>
        <Txt s={14} c={T.sub}>Only you and {label(s, p.id)} can see these. The rest of the family can’t. Swipe left on your own message to delete it for you both, or on theirs to hide it from you.</Txt>
        <View style={{ flex: 1, justifyContent: 'flex-end', gap: 10 }}>{list.map((m, k) => { const d = local(m.at).day, first = !k || local(list[k - 1].at).day !== d, by = m.mine ? s.t.people[s.me] : p; return (
          <View key={m.id} style={{ gap: 10 }}>{first ? <Txt s={13} w={600} c={T.sub} style={{ textAlign: 'center' }}>{d === today ? 'Today' : dayShort(d)}</Txt> : null}
            <Swipe t={m.mine ? 'Delete' : 'Hide'} label={`${m.mine ? 'You' : label(s, p.id)}: ${m.t}`} onPress={() => dropPrivate(m)}><View style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '82%', borderRadius: R, backgroundColor: by ? pale(by.color) : T.fog, paddingVertical: 10, paddingHorizontal: 15 }}><Txt>{m.t}</Txt></View></Swipe>
            {m.failed ? <Txt s={13} c={T.red} style={{ alignSelf: 'flex-end' }}>Not sent. {label(s, p.id)} can’t get private messages now.</Txt> : m.mine && k === n - 1 ? <Txt s={13} c={T.sub} style={{ alignSelf: 'flex-end', marginTop: -4 }}>{m.sent ? `Sent ${clock(local(m.at).time)}` : syncing === 'offline' ? 'Waiting for a connection' : 'Sending…'}</Txt> : null}
          </View>); })}</View>
      </Page>
    );
  }
  return (
    <Page><Back onPress={leave} /><H1>Private messages</H1><Txt c={T.sub}>Between you and one other grown-up. For something the whole family should see, use the chat on an event.</Txt>
      {all.map((x) => { const last = chatWith(s, x).at(-1), fresh = unreadFrom(s, x); return (
        <Tap key={x.id} accessibilityLabel={`Message ${label(s, x.id)}${fresh ? `, ${fresh} new` : ''}`} onPress={() => router.push({ pathname: '/messages', params: { to: x.id } })} style={[row, { gap: 12, minHeight: 76, borderRadius: R, backgroundColor: pale(x.color), padding: 14 }]}><Face person={x} s={48} /><View style={{ flex: 1 }}><Txt s={18} w={700}>{label(s, x.id)}</Txt><Txt s={15} w={fresh ? 700 : 400} numberOfLines={1}>{last ? (last.mine ? 'You: ' : '') + last.t : 'Say hello'}</Txt></View><View style={{ alignItems: 'flex-end', gap: 4 }}>{last ? <Txt s={13} w={600}>{when(last.at)}</Txt> : null}{fresh ? <View style={[center, { minWidth: 24, height: 24, borderRadius: 12, backgroundColor: T.ink, paddingHorizontal: 7 }]}><Txt s={13} w={700} c="#fff">{fresh}</Txt></View> : null}</View></Tap>); })}
      {all.length ? null : <View style={{ backgroundColor: T.fog, borderRadius: R, padding: 18, gap: 12 }}><Txt w={700}>No other grown-up has joined yet</Txt><Txt>{s.mode === 'account' ? 'Invite one from your family. You can message them once they’ve joined.' : 'Sign in, then invite one from your family. You can message them once they’ve joined.'}</Txt>{s.mode === 'account' ? <Btn t="Invite someone" onPress={() => router.push('/family?edit=1')} /> : <LinkBtn t="Sign in" onPress={() => router.push('/sign-in')} />}</View>}
    </Page>
  );
}
