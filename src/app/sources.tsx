import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { BRAND } from '../brand';
import { hasServer } from '../data/remote';
import { mail, say, useStore } from '../data/store';
import { AddSheet } from '../ui/AddSheet';
import { R, T } from '../ui/theme';
import { Back, Card, H1, H2, Page, Small, Txt, row } from '../ui/kit';

const Way = ({ t, d, children }: { t: string; d: string; children?: ReactNode }) => <Card style={{ paddingVertical: 18, gap: 10, alignItems: 'flex-start' }}><H2 size={22}>{t}</H2><Txt>{d}</Txt>{children}</Card>;
export default function Sources() {
  const s = useStore(), [add, setAdd] = useState(false), to = mail(s);
  return (
    <View style={{ flex: 1 }}>
      <Page><Back onPress={() => router.back()} /><H1 style={{ paddingHorizontal: 4 }}>Ways to add</H1>
        <Way t="WhatsApp messages" d={`Press and hold a message, tap Share, then choose ${BRAND.name}. No Share option? Share a screenshot.`}><Small tone="white" t="Paste one instead" onPress={() => setAdd(true)} /></Way>
        <Way t="School emails and PDFs" d={to ? 'Forward them here, or set your email to forward the school’s messages automatically.' : hasServer && BRAND.forwarding ? 'Create an account to get your family’s own forwarding address.' : `Open the email, tap Share, then choose ${BRAND.name}. PDFs work the same way.`}>
          {to ? <View style={[row, { alignSelf: 'stretch', gap: 8, backgroundColor: '#fff', borderRadius: R, padding: 5, paddingLeft: 14 }]}><Txt s={15} w={600} style={{ flex: 1 }} selectable>{to}</Txt><Small t="Copy" onPress={() => { void Clipboard.setStringAsync(to); say('Address copied'); }} /></View> : hasServer && BRAND.forwarding ? <Small tone="white" t="Create an account" onPress={() => router.push('/sign-in')} /> : null}</Way>
        <Way t="Photos and screenshots" d="Snap a flyer or letter, or pick one you’ve saved."><Small tone="white" t="Add a photo" onPress={() => setAdd(true)} /></Way>
        <Txt s={14} c={T.sub} style={{ paddingHorizontal: 4 }}>Everything lands in your inbox first. Nothing joins the plan until you approve it.</Txt>
      </Page><AddSheet open={add} onClose={() => setAdd(false)} />
    </View>
  );
}
