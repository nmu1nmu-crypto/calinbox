import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { checkCode, join, openFamily, sendCode, signIn, start, startFamily } from '../data/remote';
import { withApple, withGoogle } from '../platform/oauth';
import { fresh, get, set } from '../data/store';
import { Back, Btn, Field, H1, Input, LinkBtn, Page, Txt, Warn } from '../ui/kit';
import { T } from '../ui/theme';

export default function SignIn() {
  const [step, setStep] = useState<'email' | 'code' | 'invite'>('email'), [email, setEmail] = useState(''), [code, setCode] = useState(''), [inv, setInv] = useState(''), [bad, setBad] = useState(''), [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<string>, ok: () => void | Promise<void>) => { setBusy(true); setBad(''); try { const e = await f(); if (e) setBad(e); else await ok(); } catch { setBad('No connection. Try again when you’re online.'); } setBusy(false); };
  const inside = async () => {
    if (await openFamily()) { await start(); router.replace('/'); return; }
    // A plan already made on this phone moves into the account.
    if (get().mode === 'phone' && get().me) { const e = await startFamily(); if (e) { setBad(e); return; } await start(); router.replace('/'); return; }
    setStep('invite');
  };
  return (
    <Page bg={T.page} pad={20}>
      <Back onPress={() => (step === 'code' ? setStep('email') : router.back())} />
      {step === 'email' ? <>
        <H1>What’s your email?</H1><Txt c={T.sub}>We’ll send you a code. There’s no password to remember.</Txt>
        <Field label="Email"><Input style={{ backgroundColor: '#fff' }} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" inputMode="email" placeholder="you@example.com" /></Field>
        <Txt s={14} c={T.sub}>By continuing you agree to the terms of use.</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}><LinkBtn t="Terms of use" onPress={() => router.push('/terms')} /><LinkBtn t="How your data is handled" onPress={() => router.push('/privacy')} /></View>
        {bad ? <Warn box t={bad} /> : null}<View style={{ flex: 1 }} />
        <Btn t={busy ? 'Sending…' : 'Send me a code'} disabled={busy || !/^\S+@\S+\.\S+$/.test(email.trim())} onPress={() => run(() => sendCode(email), () => setStep('code'))} />
        {signIn.apple ? <Btn tone="white" t="Continue with Apple" onPress={() => run(withApple, inside)} /> : null}
        {signIn.google ? <Btn tone="white" t="Continue with Google" onPress={() => run(withGoogle, inside)} /> : null}
      </> : step === 'code' ? <>
        <H1>Check your email</H1><Txt c={T.sub}>Type the code we sent to {email.trim()}.</Txt>
        <Field label="Code"><Input style={{ backgroundColor: '#fff', fontSize: 24, letterSpacing: 6 }} value={code} onChangeText={setCode} keyboardType="number-pad" inputMode="numeric" autoComplete="one-time-code" maxLength={8} /></Field>
        {bad ? <Warn box t={bad} /> : null}<View style={{ flex: 1 }} />
        <Btn t={busy ? 'Checking…' : 'Continue'} disabled={busy || code.replace(/\D/g, '').length < 6} onPress={() => run(() => checkCode(email, code), inside)} />
        <View style={{ alignItems: 'center' }}><LinkBtn t="Send a new code" onPress={() => run(() => sendCode(email), () => {})} /></View>
      </> : <>
        <H1>Joining someone?</H1><Txt c={T.sub}>If someone in your family already uses the app, type the invite they sent you. Otherwise start a new family.</Txt>
        <Field label="Invite code"><Input style={{ backgroundColor: '#fff', fontSize: 20, letterSpacing: 3 }} value={inv} onChangeText={setInv} autoCapitalize="characters" autoComplete="off" maxLength={14} /></Field>
        {bad ? <Warn box t={bad} /> : null}<View style={{ flex: 1 }} />
        <Btn t={busy ? 'Joining…' : 'Join family'} disabled={busy || inv.replace(/[^a-z0-9]/gi, '').length !== 10} onPress={() => run(() => join(inv), async () => { await start(); router.replace('/'); })} />
        <Txt s={14} c={T.sub}>You need to be 18 or over to start a family.</Txt>
        <Btn tone="white" t="Start a new family" onPress={() => { set({ ...fresh(), mode: 'phone' }); router.replace('/family'); }} />
      </>}
    </Page>
  );
}
