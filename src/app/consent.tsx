import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { isKid, set, setLive, setSettings, useStore } from '../data/store';
import { start } from '../data/remote';
import { aiStatus } from '../platform/reader';
import { allowAlerts } from '../platform/alerts';
import { BRAND } from '../brand';
import { R, T } from '../ui/theme';
import { Back, Btn, H1, Icon, LinkBtn, Page, Txt, center, row } from '../ui/kit';
import { KID_SEES } from './settings';
import type { IconKey } from '../ui/paths';

const POINTS: [IconKey, string, string][] = [['share', 'Only what you share', 'We can’t see your chats or your email inbox.'], ['check', 'You approve every event', 'Nothing is added until you say so.'], ['trash', 'Originals are deleted', 'When you approve or discard, or after 7 days.']];
export default function Consent() {
  const s = useStore(), kid = isKid(s), again = s.onboarded, [st, setSt] = useState('');
  useEffect(() => { void aiStatus().then(setSt); }, []);
  const go = async (ai: boolean) => { setSettings({ ai }); if (!again) { await allowAlerts().then((yes) => setLive({ alerts: yes ? 'on' : 'off' })).catch(() => {}); set({ onboarded: true }); void start(); router.dismissAll?.(); router.replace('/today'); } else router.back(); };
  return (
    <Page bg={T.page} pad={20} foot={<><Btn t="Turn on reading" onPress={() => void go(true)} /><Btn tone="white" t="Not now, I’ll type events in" onPress={() => void go(false)} /></>}>
      {again ? <Back onPress={() => router.back()} /> : <Txt s={15} w={700}>{s.mode === 'account' ? 'One last thing' : 'Step 3 of 3'}</Txt>}
      <H1>Reading that stays on your phone</H1>
      {kid && !again ? <View style={{ backgroundColor: '#fff', borderRadius: R, padding: 16, gap: 6 }}><Txt w={700}>What your family can see</Txt><Txt s={15}>{KID_SEES}</Txt></View> : null}
      <Txt>{BRAND.name} finds dates, places and what to bring using only what’s built into your phone. What you share isn’t sent to an AI company.</Txt>
      {POINTS.map(([n, t, d]) => <View key={t} style={[row, { gap: 14, backgroundColor: '#fff', borderRadius: R, padding: 16 }]}><View style={[center, { width: 48, height: 48, borderRadius: R, backgroundColor: T.tint }]}><Icon n={n} /></View><View style={{ flex: 1 }}><Txt w={700}>{t}</Txt><Txt s={14} c={T.sub}>{d}</Txt></View></View>)}
      {st === 'none' ? <Txt s={14} c={T.sub}>This phone doesn’t have built-in AI, so it uses a simpler reader. It finds most dates and times, and you fill in anything it misses.</Txt> : st === 'off' ? <Txt s={14} c={T.sub}>Your phone’s own AI is switched off. Turn it on in your phone’s settings for better results.</Txt> : null}
      <LinkBtn t="How your data is handled" onPress={() => router.push('/privacy')} />
    </Page>
  );
}
