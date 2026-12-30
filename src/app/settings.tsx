import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { deleteEverything, exportAll, hasServer, registerPhone, signOut, testAlert } from '../data/remote';
import { isKid, say, setLive, setSettings, useLive, useStore } from '../data/store';
import { allowAlerts } from '../platform/alerts';
import { saveText } from '../platform/files';
import { shareFile } from '../platform/share';
import { T } from '../ui/theme';
import { hasPlans, planLine } from '../data/plan';
import { Back, Btn, Card, H1, H2, Page, RowLink, Sheet, Tile, Toggle, Txt } from '../ui/kit';

export const KID_SEES = 'Everyone in your family can see what you add here: plans, messages, shopping and chores. They can’t see your location, your other apps or anything you haven’t added. A grown-up in your family can end your sign-in. You can delete it yourself at any time. If you’re not sure about something, ask a grown-up you trust.';
export default function Settings() {
  const s = useStore(), { syncing, alerts: allowed } = useLive(), { mods, alerts } = s.settings, [del, setDel] = useState(false), [busy, setBusy] = useState(false);
  const kid = isKid(s);
  const mod = (k: keyof typeof mods, t: string, last = false) => <Toggle label={t} on={mods[k]} last={last} onPress={() => setSettings({ mods: { ...mods, [k]: !mods[k] } })} />;
  const alert = (k: keyof typeof alerts, t: string, last = false) => <Toggle label={t} on={alerts[k]} last={last} onPress={() => { const on = !alerts[k]; setSettings({ alerts: { ...alerts, [k]: on } }); void (on ? allowAlerts() : Promise.resolve(true)).then((ok) => { if (on) setLive({ alerts: ok ? 'on' : 'off' }); if (!ok && Platform.OS !== 'web') say('Alerts are off for this app in your phone’s settings.'); return registerPhone(); }); }} />;
  const turnOn = async () => { if (allowed === 'off') { void Linking.openSettings(); return; } const ok = await allowAlerts(); setLive({ alerts: ok ? 'on' : 'off' }); if (ok) { say('Alerts are on'); void registerPhone(); } };
  const test = async () => say((await testAlert()) || 'Sent. It should arrive in a few seconds.');
  const wipe = async () => { setBusy(true); const e = await deleteEverything(); setBusy(false); if (e) say(e); else { setDel(false); router.dismissAll(); router.replace('/welcome'); } };
  return (
    <View style={{ flex: 1 }}>
      <Page>
        <Back onPress={() => router.back()} /><H1 style={{ paddingHorizontal: 4 }}>Settings</H1>
        {s.mode === 'sample' ? <Card style={{ paddingVertical: 16, gap: 10 }}><Txt w={600}>This is a made-up family, so you can look around.</Txt><Btn t="Set up my own family" onPress={() => void wipe()} /></Card> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{kid ? null : <><Tile n="people" t="Family and colours" onPress={() => router.push('/family?edit=1')} /><Tile n="school" t="School dates" onPress={() => router.push('/school')} /><Tile n="link" t="Share with a sitter" onPress={() => router.push('/sitter')} /></>}<Tile n="share" t="Ways to add" onPress={() => router.push('/sources')} /></View>
        {kid ? <Card style={{ paddingVertical: 16, gap: 6 }}><Txt w={700}>What your family can see</Txt><Txt>{KID_SEES}</Txt></Card> : null}
        <Card>{hasPlans && !kid ? <RowLink t="Your plan" v={planLine(s)} onPress={() => router.push('/plan')} /> : null}<RowLink t="Calendars" v={s.settings.calendars.length > 1 ? `${s.settings.calendars.length} calendars` : s.settings.calendars[0]?.name || 'Not connected'} onPress={() => router.push('/calendars?edit=1')} /><RowLink t="Kitchen tablet view" onPress={() => router.push('/wall')} /><RowLink last t="Reading what you share" v={s.settings.ai ? 'On' : 'Off'} onPress={() => (s.settings.ai ? (setSettings({ ai: false }), say('Reading is off', () => setSettings({ ai: true }))) : router.push('/consent'))} /></Card>
        <H2 style={{ paddingHorizontal: 4 }}>Show only what you use</H2><Card>{mod('shop', 'Shopping list')}{mod('meals', 'Meal plan')}{mod('chores', 'Chores and stars', true)}</Card>
        <H2 style={{ paddingHorizontal: 4 }}>Alerts</H2>
        {s.mode !== 'sample' && Platform.OS !== 'web' ? <Card>{allowed === 'on' ? <RowLink last={s.mode !== 'account'} t="Alerts on this device" v="On" onPress={() => void Linking.openSettings()} /> : <RowLink last t="Alerts on this device" v={allowed === 'ask' ? 'Off. Turn on' : 'Off. Open settings'} onPress={() => void turnOn()} />}{allowed === 'on' && s.mode === 'account' ? <RowLink last t="Send a test alert" onPress={() => void test()} /> : null}</Card> : null}
        <Card>{alert('morning', 'Morning summary at 7am')}{alert('pack', 'What to pack, the evening before')}{alert('changes', 'When someone changes a plan')}{alert('messages', 'When someone sends a message')}{kid ? null : alert('asks', 'When someone asks you for a lift')}{alert('fresh', 'New events to check', true)}</Card>
        <H2 style={{ paddingHorizontal: 4 }}>Your data</H2>
        <Card><RowLink t="How your data is handled" onPress={() => router.push('/privacy')} /><RowLink t="Terms of use" onPress={() => router.push('/terms')} /><RowLink t="Download everything" onPress={async () => { try { await shareFile(await saveText('family-plan.json', exportAll())); } catch { say('That didn’t work. Please try again.'); } }} />
          {s.mode === 'phone' && hasServer ? <RowLink t="Share this plan with my family" onPress={() => router.push('/sign-in')} /> : null}{s.mode === 'account' ? <RowLink t="Sign out" onPress={async () => { try { await signOut(); router.dismissAll(); router.replace('/welcome'); } catch { say('You need to be online to sign out.'); } }} /> : null}
          <RowLink last c={T.red} t={s.mode === 'account' ? 'Delete my account' : 'Delete everything'} onPress={() => setDel(true)} /></Card>
        <Txt s={14} c={T.sub} style={{ paddingHorizontal: 4 }}>{s.mode === 'account' ? (syncing === 'offline' ? 'Offline. Your changes will be shared when you’re back online.' : 'Shared with your family.') : 'Saved on this phone only.'}</Txt>
      </Page>
      <Sheet open={del} onClose={() => setDel(false)} title={s.mode === 'account' ? 'Delete your account?' : 'Delete everything?'}><Txt>{s.mode === 'account' ? kid ? 'This removes your sign-in and everything on this phone. Your place in the family plan stays, and a grown-up can remove it. It can’t be undone.' : 'This removes you and everything on this phone. If you’re the last grown-up in the family, the whole plan is deleted too, along with any children’s sign-ins. It can’t be undone.' : 'This removes the whole plan from this phone. It can’t be undone.'}</Txt><Btn tone="red" disabled={busy} t={busy ? 'Deleting…' : 'Delete'} onPress={() => void wipe()} /><Btn tone="fog" t="Keep it" onPress={() => setDel(false)} /></Sheet>
    </View>
  );
}
