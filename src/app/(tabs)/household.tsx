import { router } from 'expo-router';
import { Fragment, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import type { Meal, Person } from '../../core/types';
import { AISLE_ORDER, aisleOf } from '../../core/shop';
import { dayName, plus } from '../../core/dates';
import { iconFor } from '../../core/parse';
import { isKid, kids, patch, put, remove, rows, say, stamp, starsOf, uid, useLive, useStore } from '../../data/store';
import { R, T, pale } from '../../ui/theme';
import { Btn, Card, Face, Field, H1, H2, Icon, IconBtn, Input, LinkBtn, Page, Seg, Sheet, Small, Star, Tap, Tick, Txt, center, row } from '../../ui/kit';

type Tab = 'shop' | 'meals' | 'chores';
/** One tick per chore per day. The id is made from both, so two phones ticking at once still give one star. */
export const tickChore = (id: string, personId: string, date: string, on: boolean) => put('chore_done', [{ id: `${id}-${date}`, choreId: id, personId, date, deleted: !on }]);
export const goalLine = (p: Person, stars: number) => (!p.goal ? 'No reward set yet' : stars >= (p.goalStars || 20) ? `Earned ${p.goal}!` : `${(p.goalStars || 20) - stars} more for ${p.goal}`);
const join = (x: string[]) => (x.length > 1 ? x.slice(0, -1).join(', ') + ' and ' + x[x.length - 1] : x[0] || '');

export default function Household() {
  const s = useStore(), { today } = useLive(), m = s.settings.mods, wide = useWindowDimensions().width >= 900;
  const tabs = ([['shop', 'Shopping'], ['meals', 'Meals'], ['chores', 'Chores']] as const).filter(([k]) => m[k]).map(([k, t]) => ({ k, t }));
  const [want, setTab] = useState<Tab>('shop'), tab = tabs.some((x) => x.k === want) ? want : tabs[0]?.k;
  const [item, setItem] = useState(''), [meal, setMeal] = useState<Meal | null>(null), [need, setNeed] = useState(''), [kid, setKid] = useState(''), [chore, setChore] = useState('');
  /** A child ticks their own chores. Grown-ups choose them, and what the stars are for. */
  const child = isKid(s), can = (id: string) => !child || id === s.me;
  const shop = rows(s, 'shopping'), who = s.t.people[kid];
  const buy = (ts: string[]) => put('shopping', ts.map((t) => ({ id: uid(), t, aisle: aisleOf(t), personId: s.me, on: false, at: stamp() })));
  const add = () => { const ts = item.split(/,|\n/).map((x) => x.trim()).filter(Boolean); if (ts.length) buy(ts); setItem(''); };
  const mealOf = (d: string): Meal => s.t.meals[d] && !s.t.meals[d].deleted ? s.t.meals[d] : { id: d, date: d, t: '', need: [], updatedAt: '' };
  const addMeal = (x: Meal) => { buy(x.need); patch('meals', x.id, { added: true }); say(`Added ${join(x.need).toLowerCase()} to shopping`); };
  const mine = rows(s, 'chores').filter((c) => c.personId === kid).sort((a, b) => a.order - b.order);
  const newChore = () => { const t = chore.trim(); if (t) put('chores', [{ id: uid(), personId: kid, t, icon: iconFor(t), order: mine.length }]); setChore(''); };
  const part = (tab: Tab | undefined) => tab === 'shop' ? <>
          <View style={[row, { gap: 8 }]}><Input value={item} onChangeText={setItem} onSubmitEditing={add} submitBehavior="submit" accessibilityLabel="Add to shopping" placeholder="Add milk, bread…" style={{ flex: 1, minWidth: 0 }} /><Tap accessibilityLabel="Add to list" onPress={add} style={[center, { width: 52, height: 52, borderRadius: R, backgroundColor: T.ink }]}><Icon n="plus" c="#fff" /></Tap></View>
          {[...new Set([...AISLE_ORDER, ...shop.map((x) => x.aisle)])].map((a) => { const x = shop.filter((y) => y.aisle === a).sort((p, q) => p.at.localeCompare(q.at)); return x.length ? <Card key={a} style={{ paddingVertical: 12 }}><H2 size={18}>{a}</H2>{x.map((y) => <Tick key={y.id} strike t={y.t} on={y.on} onPress={() => patch('shopping', y.id, { on: !y.on })} right={<Face id={y.personId} s={30} />} />)}</Card> : null; })}
          {shop.some((x) => x.on) ? <Btn tone="fog" t="Clear ticked items" onPress={() => { const x = shop.filter((y) => y.on); remove('shopping', x.map((y) => y.id)); say('Cleared', () => put('shopping', x)); }} /> : null}
          {shop.length ? null : <Txt c={T.sub} style={{ padding: 4 }}>Your list is empty. Everyone in the family sees what you add.</Txt>}
        </> : tab === 'meals' ? Array.from({ length: 7 }, (_, k) => mealOf(plus(today, k))).map((x, k) => (
          <Card key={x.date} style={{ paddingVertical: 14 }}><Tap accessibilityLabel={`${dayName(x.date)}, ${x.t || 'choose a meal'}`} onPress={() => { setMeal(x); setNeed(x.need.join(', ')); }} style={[row, { gap: 12 }]}><View style={{ flex: 1 }}><Txt s={14} w={600}>{k ? dayName(x.date) : 'Tonight'}</Txt><H2 size={22}>{x.t || 'Choose a meal'}</H2></View><View style={[center, { width: 56, height: 56, borderRadius: 28, backgroundColor: '#fff' }]}><Icon n={x.t ? 'eat' : 'plus'} s={28} /></View></Tap>{x.need.length && x.t ? x.added ? <Txt s={14} c={T.sub} style={{ paddingTop: 6 }}>On the shopping list</Txt> : <LinkBtn t={`Add ${join(x.need).toLowerCase()} to shopping`} onPress={() => addMeal(x)} /> : null}</Card>
        )) : tab === 'chores' ? kids(s).length ? kids(s).map((p) => { const list = rows(s, 'chores').filter((c) => c.personId === p.id).sort((a, b) => a.order - b.order), stars = starsOf(s, p), goal = p.goalStars || 20; return (
          <View key={p.id} style={{ backgroundColor: pale(p.color), borderRadius: R, padding: 16, gap: 12 }}>
            <Tap accessibilityLabel={child ? `${p.name}, ${stars} stars` : `Change ${p.name}’s chores and reward`} accessibilityRole={child ? 'none' : 'button'} onPress={child ? undefined : () => setKid(p.id)} style={[row, { gap: 12 }]}><Face person={p} s={60} /><View style={{ flex: 1 }}><H2 size={24}>{p.name}</H2><Txt s={15} w={600}>{goalLine(p, stars)}</Txt></View><Txt s={30} w={700}>{stars}</Txt><Star s={24} /></Tap>
            {p.goal ? <View style={{ height: 14, borderRadius: 7, backgroundColor: 'rgba(255,255,255,.6)', overflow: 'hidden' }}><View style={{ height: 14, borderRadius: 7, backgroundColor: T.ink, width: `${Math.max(0, Math.min(100, (stars / goal) * 100))}%` }} /></View> : null}
            {list.length ? <View style={{ backgroundColor: '#fff', borderRadius: R, paddingHorizontal: 16, paddingVertical: 4 }}>{list.map((c) => { const d = s.t.chore_done[`${c.id}-${today}`], on = !!d && !d.deleted; return <Tick key={c.id} t={c.t} on={on} onPress={() => (can(p.id) ? tickChore(c.id, p.id, today, !on) : say(`Only ${p.name} or a grown-up can tick this`))} right={<Icon n={c.icon} />} />; })}</View> : child ? <Txt w={500}>No chores yet</Txt> : <Btn tone="white" t="Choose chores" onPress={() => setKid(p.id)} />}
            {list.length && !child ? <Btn t={`Hand the phone to ${p.name}`} onPress={() => router.push(`/kid/${p.id}`)} /> : null}
          </View>); }) : <Txt c={T.sub} style={{ padding: 4 }}>Add a child in Settings to give them chores and stars.</Txt> : null;
  return (
    <View style={{ flex: 1 }}>
      <Page tabs max={wide ? 1200 : undefined}>
        <H1 style={{ paddingHorizontal: 4 }}>Household</H1>
        {tabs.length > 1 && !wide ? <Seg<Tab> items={tabs} value={tab} onChange={setTab} /> : null}
        {wide ? <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>{tabs.map((x) => <View key={x.k} style={{ flex: 1, gap: 14 }}><H2 style={{ paddingHorizontal: 4 }}>{x.t}</H2>{part(x.k)}</View>)}</View> : <Fragment key={tab}>{part(tab)}</Fragment>}
      </Page>
      <Sheet open={!!meal} onClose={() => setMeal(null)} title={meal ? (meal.date === today ? 'Tonight' : dayName(meal.date)) : ''}>
        {meal ? <><Field label="Meal"><Input value={meal.t} onChangeText={(t) => setMeal({ ...meal, t })} placeholder="Tacos" /></Field><Field label="Anything to buy? (optional)"><Input value={need} onChangeText={setNeed} placeholder="Coriander, limes" /></Field>
          <Btn t="Save" onPress={() => { const n = need.split(',').map((x) => x.trim()).filter(Boolean); if (meal.t.trim()) put('meals', [{ ...meal, t: meal.t.trim(), need: n, added: !!meal.added && n.join() === meal.need.join() }]); else remove('meals', [meal.id]); setMeal(null); }} /></> : null}
      </Sheet>
      <Sheet open={!!who} onClose={() => setKid('')} title={who ? `${who.name}’s chores` : ''}>
        {who ? <>
          {mine.length ? <Card style={{ paddingVertical: 4 }}>{mine.map((c) => <View key={c.id} style={[row, { minHeight: 50, gap: 10 }]}><Icon n={c.icon} /><Txt w={500} style={{ flex: 1 }}>{c.t}</Txt><IconBtn n="x" s={20} c={T.sub} label={`Remove ${c.t}`} onPress={() => remove('chores', [c.id])} style={{ marginRight: -12 }} /></View>)}</Card> : null}
          <View style={[row, { gap: 8 }]}><Input value={chore} onChangeText={setChore} onSubmitEditing={newChore} accessibilityLabel="New chore" placeholder="Make bed" style={{ flex: 1, minWidth: 0 }} /><Small tone="fog" t="Add" onPress={newChore} style={{ height: 52 }} /></View>
          <Field label="What are the stars for?"><Input value={who.goal || ''} onChangeText={(goal) => patch('people', who.id, { goal })} placeholder="film night" /></Field>
          <Field label="Stars needed"><View style={[row, { gap: 8 }]}>{[10, 20, 30, 50].map((n) => <Small key={n} t={String(n)} tone={(who.goalStars || 20) === n ? 'ink' : 'fog'} onPress={() => patch('people', who.id, { goalStars: n })} style={{ flex: 1 }} />)}</View></Field>
          {who.goal && starsOf(s, who) >= (who.goalStars || 20) ? <Btn t={`Use ${who.goalStars || 20} stars for ${who.goal}`} onPress={() => { const was = who.starsSpent || 0; patch('people', who.id, { starsSpent: was + (who.goalStars || 20) }); setKid(''); say(`Enjoy ${who.goal}!`, () => patch('people', who.id, { starsSpent: was })); }} /> : null}
          <Btn tone="fog" t="Done" onPress={() => setKid('')} />
        </> : null}
      </Sheet>
    </View>
  );
}
