import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, View } from 'react-native';
import { setSettings, useLive, useStore } from '../data/store';
import { allow, allowed, chooseCalendar, hasCalendars, list, readBusy, syncCalendar, type PhoneCalendar } from '../platform/calendar';
import { T } from '../ui/theme';
import { Back, Btn, Card, H1, H2, Page, Small, Toggle, Txt, Warn } from '../ui/kit';

const HELP = Platform.OS === 'android' ? 'Open the Settings app, then Passwords and accounts, add the account and switch on Calendar.' : 'Open the Settings app, then Apps, Calendar, Calendar Accounts. Add the account there and switch on Calendars.';
export default function Calendars() {
  const s = useStore(), { found } = useLive(), { edit } = useLocalSearchParams<{ edit?: string }>(), [cals, setCals] = useState<PhoneCalendar[] | null>(null), [no, setNo] = useState(false);
  const { calendars, calendarId, busyIds } = s.settings, sample = s.mode === 'sample', chosen = (id: string) => calendars.some((c) => c.id === id);
  const show = useCallback(async () => { try { if (await allowed()) { setNo(false); setCals(await list()); } } catch { setNo(true); } }, []);
  const ask = async () => { try { if (await allow()) { setNo(false); setCals(await list()); } else setNo(true); } catch { setNo(true); } };
  // Coming back from the phone's settings, a new account should be here without starting again.
  useEffect(() => { if (!hasCalendars || sample) return; void show(); const a = AppState.addEventListener('change', (x) => { if (x === 'active') void show(); }); return () => a.remove(); }, [show, sample]);
  const next = () => { void syncCalendar(); void readBusy(); if (edit) router.back(); else router.push('/consent'); };
  const note = (c: PhoneCalendar) => { const n = found[c.id], from = c.account || 'On this phone'; return !chosen(c.id) ? from : n === undefined ? `${from} · Reading…` : n < 0 ? `${from} · Can’t be read right now` : `${from} · ${n === 1 ? '1 event' : `${n} events`}`; };
  const rest = cals?.filter((c) => !chosen(c.id)) || [], into = cals?.filter((c) => c.canWrite && chosen(c.id)) || [];
  return (
    <Page pad={20} foot={<Btn t={edit ? 'Done' : 'Continue'} onPress={next} />}>
      {edit ? <Back onPress={() => router.back()} /> : <Txt s={15} w={700}>Step 2 of 3</Txt>}
      <H1>Keep the calendars you use</H1>
      <Txt c={T.sub}>{s.mode === 'account' ? 'Switch on as many as you like. Their events join the plan, and everyone in your family can see them.' : 'Switch on as many as you like. Their events join the plan. If you share the plan later, your family will see them too.'}</Txt>
      {sample ? <Warn box t="You’re looking around a made-up family. Set up your own family in Settings to connect your calendars." />
        : !hasCalendars ? <Card style={{ paddingVertical: 14 }}><Txt c={T.sub}>Connecting a calendar works in the phone app, not in the browser.</Txt></Card>
        : !cals ? <Btn tone="fog" t="Choose from my calendars" onPress={() => void ask()} /> : null}
      {no ? <><Warn box t="We can’t see your calendars. Allow full calendar access in your phone’s settings, then come back." /><Btn tone="fog" t="Open settings" onPress={() => void Linking.openSettings()} /></> : null}
      {cals ? <>
        {cals.length ? <Card>{cals.map((c, k) => <Toggle key={c.id} label={c.name} sub={note(c)} on={chosen(c.id)} last={k === cals.length - 1} onPress={() => chooseCalendar(c, !chosen(c.id))} />)}</Card> : null}
        <View style={{ gap: 4 }}><Txt s={15} w={600}>Is a Google, iCloud or Outlook calendar missing?</Txt><Txt s={14} c={T.sub}>{HELP}</Txt></View>
        {into.length ? <View><H2 style={{ paddingBottom: 4 }}>Add new plans to</H2><Txt s={14} c={T.sub} style={{ paddingBottom: 8 }}>What you approve here is copied to one calendar, so it shows there too.</Txt><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[...into, { id: '', name: 'None', account: '' }].map((c) => <Small key={c.id || 'none'} tone={calendarId === c.id ? 'ink' : 'fog'} t={c.account && into.some((x) => x.id !== c.id && x.name === c.name) ? `${c.name}, ${c.account}` : c.name} aria-pressed={calendarId === c.id} onPress={() => setSettings({ calendarId: c.id })} />)}</View></View> : null}
        {rest.length ? <View><H2 style={{ paddingBottom: 4 }}>Only check for clashes</H2><Txt s={14} c={T.sub} style={{ paddingBottom: 8 }}>For work calendars. We only see when you’re busy, never what for, and it stays on this device.</Txt><Card>{rest.map((c, k) => { const on = busyIds.includes(c.id); return <Toggle key={c.id} label={c.name} sub={c.account} on={on} last={k === rest.length - 1} onPress={() => setSettings({ busyIds: on ? busyIds.filter((x) => x !== c.id) : [...busyIds, c.id] })} />; })}</Card></View> : null}
      </> : null}
    </Page>
  );
}
