import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { set, setSettings, useStore } from '../data/store';
import { allow, hasCalendars, list, readBusy, syncCalendar, type PhoneCalendar } from '../platform/calendar';
import { R, T } from '../ui/theme';
import { Back, Btn, Card, H1, H2, Icon, Page, Tap, Toggle, Txt, Warn, row } from '../ui/kit';

export default function Calendars() {
  const s = useStore(), { edit } = useLocalSearchParams<{ edit?: string }>(), [cals, setCals] = useState<PhoneCalendar[] | null>(null), [no, setNo] = useState(false);
  const load = async () => { if (await allow()) { setNo(false); setCals(await list()); } else setNo(true); };
  useEffect(() => { if (edit && hasCalendars && (s.settings.calendarId || s.settings.busyIds.length)) void load(); }, []);
  const next = () => { void syncCalendar(); void readBusy(); if (edit) router.back(); else router.push('/consent'); };
  const pick = (c: PhoneCalendar | null) => { if ((c?.id || '') !== s.settings.calendarId) { set({ links: [] }); setSettings({ calendarId: c?.id || '', calendarName: c?.name || '' }); } };
  const Option = ({ on, t, d, press }: { on: boolean; t: string; d: string; press: () => void }) => <Tap onPress={press} aria-pressed={on} style={[row, { gap: 14, minHeight: 72, paddingHorizontal: 18, paddingVertical: 12, borderRadius: R, backgroundColor: on ? T.ink : T.fog }]}><Icon n="cal" s={26} c={on ? '#fff' : T.ink} /><View style={{ flex: 1 }}><Txt s={18} w={700} c={on ? '#fff' : T.ink}>{t}</Txt><Txt s={14} c={on ? '#fff' : T.sub}>{d}</Txt></View>{on ? <Icon n="check" s={26} c="#fff" /> : null}</Tap>;
  const own = cals?.filter((c) => c.canWrite) || [], busy = cals?.filter((c) => c.id !== s.settings.calendarId) || [];
  return (
    <Page pad={20} foot={<Btn t={edit ? 'Done' : 'Continue'} onPress={next} />}>
      {edit ? <Back onPress={() => router.back()} /> : <Txt s={15} w={700}>Step 2 of 3</Txt>}
      <H1>Keep the calendar you use</H1>
      <Txt c={T.sub}>Pick one. Changes go both ways, so nothing is entered twice. Google, Apple and Outlook calendars all work if they’re on this phone.</Txt>
      <Option on={!s.settings.calendarId} t="Only in this app" d="You can connect a calendar later" press={() => pick(null)} />
      {cals ? own.map((c) => <Option key={c.id} on={c.id === s.settings.calendarId} t={c.name} d={c.account || 'On this phone'} press={() => pick(c)} />)
        : hasCalendars ? <Btn tone="fog" t="Choose from my calendars" onPress={() => void load()} /> : <Card style={{ paddingVertical: 14 }}><Txt c={T.sub}>Connecting a calendar works in the phone app, not in the browser.</Txt></Card>}
      {no ? <Warn box t="We can’t see your calendars. Allow calendar access in your phone’s settings, then try again." /> : null}
      {cals && busy.length ? <View><H2 style={{ paddingBottom: 4 }}>Check for clashes</H2><Txt s={14} c={T.sub} style={{ paddingBottom: 8 }}>Optional, for work calendars. We only see when you’re busy, never what for, and it stays on this phone.</Txt><Card>{busy.map((c, k) => { const on = s.settings.busyIds.includes(c.id); return <Toggle key={c.id} label={c.name} sub={c.account} on={on} last={k === busy.length - 1} onPress={() => setSettings({ busyIds: on ? s.settings.busyIds.filter((x) => x !== c.id) : [...s.settings.busyIds, c.id] })} />; })}</Card></View> : null}
    </Page>
  );
}
