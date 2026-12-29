import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { PAY } from '../pay';
import { hasPlans, isPaid, planLine, readsLeft } from '../data/plan';
import { isKid, say, useLive, useStore } from '../data/store';
import { buy, offers, restore, type Offer } from '../platform/pay';
import { R, T } from '../ui/theme';
import { Back, Btn, H1, H2, Icon, LinkBtn, Page, Tap, Txt, Warn, row } from '../ui/kit';

const MANAGE = Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions';
const SHOP = Platform.OS === 'ios' ? 'App Store' : 'Google Play';
/** Where a grown-up chooses a plan. Prices always come from the shop, in the person's own currency. */
export default function Plan() {
  const s = useStore(), { today } = useLive(), paid = isPaid(s), left = readsLeft(s, today, true), [list, setList] = useState<Offer[] | null>(null), [pick, setPick] = useState(''), [bad, setBad] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { if (!hasPlans) return; offers().then((o) => { setList(o); setPick((o.find((x) => x.per === 'a year') || o[0])?.id || ''); }).catch(() => { setList([]); setBad('We couldn’t reach the shop. Check your connection and try again.'); }); }, []);
  const chosen = list?.find((o) => o.id === pick);
  const go = async (f: () => Promise<boolean>, none = '') => { setBusy(true); setBad(''); try { if (await f()) { say('Your family’s plan is on'); router.back(); } else if (none) setBad(none); } catch { setBad('That didn’t go through, and you haven’t been charged by us. Please try again.'); } setBusy(false); };
  if (!hasPlans || isKid(s)) return <Page pad={20}><Back onPress={() => router.back()} /><H1>Plans</H1><Txt>{isKid(s) ? 'A grown-up in your family looks after the plan.' : 'Everything is free while we’re testing.'}</Txt></Page>;
  return (
    <Page bg={T.page} pad={20} foot={paid ? <Btn t="Change or cancel" onPress={() => void Linking.openURL(MANAGE)} /> : <Btn t={busy ? 'One moment…' : chosen?.trial ? 'Start the free trial' : 'Continue'} disabled={busy || !chosen} onPress={() => { if (chosen) void go(() => buy(chosen)); }} />}>
      <Back onPress={() => router.back()} />
      <H1>{paid ? 'Your family has a plan' : 'One plan for the whole family'}</H1>
      <Txt c={T.sub}>{paid ? planLine(s) : left ? `You can read ${left} more this month for free.` : `You’ve used this month’s ${PAY.freeReads} free readings. You can still type events in.`}</Txt>
      {['Read as many messages, photos and emails as you like', 'One price covers everyone in your family', 'Works on phones, tablets and the watch'].map((t) => <View key={t} style={[row, { gap: 12 }]}><Icon n="check" /><Txt w={600} style={{ flex: 1 }}>{t}</Txt></View>)}
      {paid ? null : <>
        {list === null ? <Txt role="status" c={T.sub}>Getting prices…</Txt> : list.map((o) => <Tap key={o.id} accessibilityRole="radio" aria-checked={o.id === pick} accessibilityLabel={`${o.name}, ${o.price} ${o.per}${o.trial ? ', ' + o.trial : ''}`} onPress={() => setPick(o.id)} style={[row, { gap: 12, minHeight: 74, borderRadius: R, borderWidth: 2, borderColor: o.id === pick ? T.ink : '#fff', backgroundColor: '#fff', padding: 16 }]}><View style={{ flex: 1 }}><H2>{o.name}</H2>{o.trial ? <Txt s={14} w={600}>{o.trial}</Txt> : null}</View><Txt s={18} w={700}>{o.price} {o.per}</Txt></Tap>)}
        <Txt s={14} c={T.sub}>Paid through the {SHOP}. It renews by itself until you cancel, which you can do in the {SHOP} up to a day before it renews.</Txt>
        <LinkBtn t="I’ve already paid" onPress={() => void go(restore, 'We couldn’t find a plan on this account.')} />
      </>}
      {bad ? <Warn box t={bad} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}><LinkBtn t="Terms of use" onPress={() => router.push('/terms')} /><LinkBtn t="How your data is handled" onPress={() => router.push('/privacy')} /></View>
    </Page>
  );
}
