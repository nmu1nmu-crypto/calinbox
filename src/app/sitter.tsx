import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { clock, dayShort, localTime, localToday } from '../core/dates';
import { endSitterLinks, hasServer, sitterLink } from '../data/remote';
import { say, useStore } from '../data/store';
import { shareText } from '../platform/share';
import { T } from '../ui/theme';
import { Back, Btn, Card, Field, H1, LinkBtn, Page, Small, Toggle, Txt } from '../ui/kit';

const tonight = () => { const n = new Date(), e = new Date(n); e.setHours(23, 59, 0, 0); return Math.max(1, Math.ceil((e.getTime() - n.getTime()) / 36e5)); };
export default function Sitter() {
  const s = useStore(), [needs, setNeeds] = useState(true), [places, setPlaces] = useState(false), [len, setLen] = useState<'t' | 'd' | 'w'>('t'), [busy, setBusy] = useState(false), live = s.sitter && s.sitter.expires > new Date().toISOString() ? s.sitter : null;
  const send = async () => { setBusy(true); try { const r = await sitterLink(len === 't' ? tonight() : len === 'd' ? 72 : 168, needs, places); if (r.url) await shareText(`Here’s our family plan. The link stops working by itself: ${r.url}`); else say(r.error || 'Something went wrong. Please try again.'); } catch { say('You need to be online to make a link.'); } setBusy(false); };
  const until = live ? new Date(live.expires) : null;
  return (
    <Page bg={T.page} pad={20} foot={s.mode === 'account' ? <Btn t={busy ? 'Making the link…' : 'Send the link'} disabled={busy} onPress={() => void send()} /> : hasServer ? <Btn t="Create an account" onPress={() => router.push('/sign-in')} /> : null}>
      <Back onPress={() => router.back()} /><H1>Share the plan with a sitter or grandparent</H1><Txt>They open a link. No app and no account, and they can’t change anything. They see initials, not your family photos.</Txt>
      <Card style={{ backgroundColor: '#fff' }}><Toggle label="What to bring" on={needs} onPress={() => setNeeds(!needs)} /><Toggle last label="Addresses" on={places} onPress={() => setPlaces(!places)} /></Card>
      <Field label="Link stops working"><View style={{ flexDirection: 'row', gap: 8 }}>{([['t', 'Tonight'], ['d', 'In 3 days'], ['w', 'In a week']] as const).map(([k, t]) => <Small key={k} t={t} tone={len === k ? 'ink' : 'white'} onPress={() => setLen(k)} style={{ flex: 1, paddingHorizontal: 6 }} />)}</View></Field>
      {live && until ? <Card style={{ backgroundColor: '#fff', paddingVertical: 14 }}><Txt w={600}>A link is working now</Txt><Txt s={14} c={T.sub}>Until {dayShort(localToday(until))}, {clock(localTime(until))}</Txt><LinkBtn t="Stop it now" c={T.red} onPress={async () => say((await endSitterLinks()) ? 'The link no longer works' : 'You need to be online to stop a link.')} /></Card> : null}
      {s.mode !== 'account' ? <Txt c={T.sub}>Links need a family account, because the plan is only on this phone at the moment.</Txt> : null}
    </Page>
  );
}
