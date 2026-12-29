import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { BRAND } from '../brand';
import { announce, readShared } from '../data/read';
import { canRead, full } from '../data/plan';
import { getLive, say, useStore } from '../data/store';
import { useShared } from '../platform/incoming';
import { R, T } from '../ui/theme';
import { Btn, Field, H1, Input, LinkBtn, Mark, Page, Txt, center, row } from '../ui/kit';

/** Opens when something is shared to the app from WhatsApp, Photos, Mail and so on. */
export default function ShareScreen() {
  const s = useStore(), { items, waiting, failed, clear } = useShared(), [from, setFrom] = useState(''), [busy, setBusy] = useState(false);
  const leave = (to: '/today' | '/inbox' | '/') => { clear(); router.replace(to); };
  const send = async () => {
    if (!canRead(s, getLive().today)) { full(s); return; }
    setBusy(true); let n = 0;
    try { for (const x of items) n += await readShared({ ...x, from }); announce(n); } catch { say('That couldn’t be read. Try sharing a screenshot.'); }
    leave('/inbox');
  };
  const text = items.map((x) => x.text).filter(Boolean).join('\n\n'), files = items.filter((x) => x.image || x.pdf).length;
  return (
    <Page pad={20} foot={!s.onboarded ? <Btn t="Set up first" onPress={() => leave('/')} /> : s.settings.ai ? <Btn t={busy ? 'Reading…' : 'Send to inbox'} disabled={busy || waiting || !items.length} onPress={() => void send()} /> : <Btn t="Turn on reading" onPress={() => router.push('/consent')} />}>
      <View style={[row, { gap: 12 }]}><View style={[center, { width: 50, height: 50, borderRadius: R, backgroundColor: T.ink }]}><Mark s={30} c="#fff" /></View><View style={{ flex: 1 }}><H1 size={24}>Add to {BRAND.name}</H1></View><LinkBtn t="Cancel" onPress={() => leave('/today')} /></View>
      {waiting ? <Txt c={T.sub}>Opening what you shared…</Txt> : items.length ? <View style={{ backgroundColor: T.tint, borderRadius: R, padding: 16, gap: 6 }}>{text ? <Txt numberOfLines={14}>{text}</Txt> : null}{files ? <Txt w={600}>{files === 1 ? (items.some((x) => x.pdf) ? '1 PDF' : '1 picture') : `${files} files`}</Txt> : null}</View> : <Txt>{failed ? 'That couldn’t be opened. Try sharing a screenshot instead.' : 'Nothing was shared.'}</Txt>}
      {items.length ? <Field label="Where’s this from? (optional)"><Input value={from} onChangeText={setFrom} placeholder="U10 Parents" /></Field> : null}
      {!s.settings.ai && s.onboarded ? <Txt c={T.sub}>Reading is off. Turn it on to find the dates in this.</Txt> : null}
    </Page>
  );
}
