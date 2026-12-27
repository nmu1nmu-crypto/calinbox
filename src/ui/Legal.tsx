import { router } from 'expo-router';
import { BRAND } from '../brand';
import legal from '../data/legal.json';
import { T } from './theme';
import { Back, Card, H1, H2, Page, Txt } from './kit';

/** The privacy and terms screens. The website shows the same words from the same file. */
export const Legal = ({ part, title }: { part: 'privacy' | 'terms'; title: string }) => (
  <Page bg={T.page} pad={20}>
    <Back onPress={() => router.back()} /><H1>{title}</H1><Txt c={T.sub}>Last updated {legal.updated}</Txt>
    {legal[part].map(([t, d]) => <Card key={t} style={{ backgroundColor: '#fff', paddingVertical: 16, gap: 6 }}><H2 size={18}>{t}</H2><Txt>{d.replaceAll('{name}', BRAND.name).replaceAll('{contact}', BRAND.contact)}</Txt></Card>)}
  </Page>
);
