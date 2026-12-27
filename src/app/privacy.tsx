import { router } from 'expo-router';
import { BRAND } from '../brand';
import { T } from '../ui/theme';
import { Back, Card, H1, H2, Page, Txt } from '../ui/kit';

const PARTS: [string, string][] = [
  ['Reading happens on your phone', 'Messages, pictures and PDFs you share are read by your phone’s own software. They aren’t sent to an AI company, and they aren’t used to train anything.'],
  ['Originals don’t stay', 'The message or picture is deleted from the app when you approve or discard the event, or after 7 days. We keep only the event you approved.'],
  ['Forwarded emails', 'An email sent to your family’s address waits on our server until one of your phones collects it. It’s then deleted from the server. Anything not collected within 7 days is deleted too.'],
  ['Your family’s plan', 'Without an account, everything stays on this phone. With an account, the plan is stored in London so your family can share it, and only people you’ve invited can open it.'],
  ['Children', 'We ask for a first name or nickname only. No surnames, no birthdays and no accounts for children.'],
  ['Work calendars', 'If you check for clashes with a work calendar, we read only the times you’re busy. That stays on your phone and isn’t shown to your family.'],
  ['You’re in control', 'You can download everything or delete it for good in Settings. There are no adverts, and we don’t sell data.'],
];
export default function Privacy() {
  return <Page bg={T.page} pad={20}><Back onPress={() => router.back()} /><H1>How your data is handled</H1><Txt>{BRAND.name} is built to hold as little as it can.</Txt>{PARTS.map(([t, d]) => <Card key={t} style={{ backgroundColor: '#fff', paddingVertical: 16, gap: 6 }}><H2 size={18}>{t}</H2><Txt>{d}</Txt></Card>)}</Page>;
}
