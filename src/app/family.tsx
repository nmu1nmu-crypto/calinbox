import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { Hair, Person } from '../core/types';
import { hasServer, invite } from '../data/remote';
import { get, patch, people, put, remove, rows, say, set, uid, useStore } from '../data/store';
import { pickAvatar } from '../platform/avatar';
import { shareText } from '../platform/share';
import { PEOPLE_COLORS, R, SKIN, SWATCHES, T, pale } from '../ui/theme';
import { Back, Btn, Face, Field, H1, H2, Input, LinkBtn, Page, Seg, Sheet, Small, Tap, Txt, center, row } from '../ui/kit';
import { HAIR } from '../ui/paths';
import { BRAND } from '../brand';

const LABELS = ['Mum', 'Dad', 'Step-mum', 'Step-dad', 'Grandma', 'Grandad', 'Carer'];
export default function Family() {
  const s = useStore(), { edit } = useLocalSearchParams<{ edit?: string }>(), all = people(s), [id, setId] = useState(''), [open, setOpen] = useState(false), p = s.t.people[id];
  const make = (kind: 'adult' | 'child', first = false) => {
    const now = people(get()), used = new Set(now.map((x) => x.color)), hair = (Object.keys(HAIR) as Hair[]).filter((h) => !now.some((x) => x.hair === h));
    const n: Person = { id: uid(), updatedAt: '', name: '', label: '', kind, color: Object.values(PEOPLE_COLORS).find((c) => !used.has(c)) || PEOPLE_COLORS.blue, hair: (kind === 'child' && hair.find((h) => h === 'spiky' || h === 'buns')) || hair[0] || 'short', skin: now[0]?.skin || SKIN[1], order: now.length };
    put('people', [n]); if (first) set({ me: n.id }); setId(n.id); setOpen(true);
  };
  useEffect(() => { if (!people(get()).length) make('adult', true); }, []);
  const save = (x: Partial<Person>) => patch('people', id, x);
  const color = (c: string) => { const other = all.find((x) => x.id !== id && x.color === c); if (other && p) patch('people', other.id, { color: p.color }); save({ color: c }); };
  const close = () => { setOpen(false); if (p && !p.name.trim() && p.id !== s.me) remove('people', [p.id]); };
  const drop = () => { setOpen(false); const uses = rows(s, 'events').filter((e) => e.kid === id || e.who === id || e.back === id); put('events', uses.map((e) => ({ ...e, kid: e.kid === id ? 'all' : e.kid, who: e.who === id ? '' : e.who, back: e.back === id ? '' : e.back }))); remove('chores', rows(s, 'chores').filter((c) => c.personId === id).map((c) => c.id)); remove('people', [id]); };
  const send = async () => { const r = await invite(id); if (!r.code) return say(r.error || 'Something went wrong. Please try again.'); const code = r.code.slice(0, 5) + ' ' + r.code.slice(5); await shareText(`Join our family on ${BRAND.name}. Install the app, sign in, then type this invite: ${code}. It works once and lasts 7 days.`); };
  const ok = all.length > 0 && all.every((x) => x.name.trim());
  return (
    <View style={{ flex: 1 }}>
      <Page pad={20} foot={<Btn t={edit ? 'Done' : 'Continue'} disabled={!ok} onPress={() => (edit ? router.back() : router.push('/calendars'))} />}>
        {edit ? <Back onPress={() => router.back()} /> : <Txt s={15} w={700}>Step 1 of 3</Txt>}
        <H1>Give everyone a face and a colour</H1>
        <Txt c={T.sub}>First names or nicknames only. Children are profiles you manage, not accounts.</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {all.map((x) => <Tap key={x.id} accessibilityLabel={`Edit ${x.name || 'new person'}`} onPress={() => { setId(x.id); setOpen(true); }} style={{ width: '48%', flexGrow: 1, maxWidth: '50%', minHeight: 158, borderRadius: R, backgroundColor: pale(x.color), padding: 14, justifyContent: 'space-between', gap: 8 }}><Face person={x} s={68} /><View><H2 size={22}>{x.name || 'Add a name'}</H2><Txt s={14} w={500}>{x.id === s.me ? (x.label ? x.label + ', that’s you' : 'That’s you') : x.kind === 'child' ? 'Child' : (x.label || 'Adult') + (x.userId ? '' : hasServer && s.mode === 'account' ? ', not joined yet' : '')}</Txt></View></Tap>)}
        </View>
        <View style={[row, { gap: 10 }]}><Small tone="fog" icon="plus" t="Child" onPress={() => make('child')} style={{ flex: 1 }} /><Small tone="fog" icon="plus" t="Grown-up" onPress={() => make('adult')} style={{ flex: 1 }} /></View>
      </Page>
      <Sheet open={open && !!p} title={p?.id === s.me ? 'About you' : p?.kind === 'child' ? 'About your child' : 'About them'} onClose={close}>
        {p ? <>
          <View style={[row, { gap: 14 }]}><Face person={p} s={84} /><View style={{ flex: 1, gap: 6 }}><Small icon="photo" t={p.photo ? 'Change photo' : 'Add a photo'} onPress={async () => { try { const u = await pickAvatar(); if (u) save({ photo: u }); } catch { say('That photo couldn’t be opened. Try another one.'); } }} />{p.photo ? <LinkBtn t="Use the drawing instead" onPress={() => save({ photo: undefined })} /> : <Txt s={14} c={T.sub}>Or keep the drawing. Only your family sees photos.</Txt>}</View></View>
          <Field label="First name or nickname"><Input value={p.name} onChangeText={(name) => save({ name: name.slice(0, 20) })} autoComplete="off" /></Field>
          {p.kind === 'adult' ? <Field label="What does the family call them?"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{LABELS.map((l) => <Small key={l} t={l} tone={p.label === l ? 'ink' : 'fog'} onPress={() => save({ label: p.label === l ? '' : l })} />)}</View></Field> : null}
          <Field label="Colour"><View style={[row, { justifyContent: 'space-between' }]}>{SWATCHES.map((c) => <Tap key={c.c} accessibilityLabel={c.name} aria-pressed={c.c === p.color} onPress={() => color(c.c)} style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 4, borderColor: c.c === p.color ? T.ink : T.bg, backgroundColor: c.c }} />)}</View></Field>
          {p.photo ? null : <Field label="Drawing"><View style={[row, { gap: 6, flexWrap: 'wrap' }]}>{(Object.keys(HAIR) as Hair[]).map((h) => <Tap key={h} accessibilityLabel={h + ' hair'} aria-pressed={h === p.hair} onPress={() => save({ hair: h })} style={[center, { width: 50, height: 50, borderRadius: 25, borderWidth: 3, borderColor: h === p.hair ? T.ink : T.bg }]}><Face person={{ ...p, hair: h }} s={42} /></Tap>)}</View><View style={[row, { gap: 8 }]}>{SKIN.map((c, k) => <Tap key={c} accessibilityLabel={`Skin tone ${k + 1}`} aria-pressed={c === p.skin} onPress={() => save({ skin: c })} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 4, borderColor: c === p.skin ? T.ink : T.bg, backgroundColor: c }} />)}</View></Field>}
          {p.kind === 'adult' && p.id !== s.me && !p.userId && s.mode === 'account' && p.name.trim() ? <Small tone="fog" icon="share" t={`Invite ${p.name.trim()}`} onPress={send} /> : null}
          <Btn t="Done" disabled={!p.name.trim()} onPress={() => setOpen(false)} />
          {p.id !== s.me && !p.userId ? <View style={center}><LinkBtn t="Remove" c={T.red} onPress={drop} /></View> : null}
        </> : null}
      </Sheet>
    </View>
  );
}
