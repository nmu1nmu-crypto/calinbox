import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { when } from '../core/dates';
import { parse } from '../core/parse';
import type { Draft } from '../core/types';
import { people, put, remove, rows, say, uid, useLive, useStore } from '../data/store';
import { T } from '../ui/theme';
import { Back, Btn, Card, Field, H1, Input, LinkBtn, Page, Tick, Txt } from '../ui/kit';

const SHUT = /\b(inset|half[- ]?term|holidays?|closed|non[- ]pupil|teacher training|bank holiday)\b/i;
export default function School() {
  const s = useStore(), { today } = useLive(), [name, setName] = useState(''), [text, setText] = useState(''), [list, setList] = useState<(Draft & { on: boolean; closed: boolean })[] | null>(null);
  const have = new Set(rows(s, 'events').map((e) => e.date + e.title.toLowerCase()));
  // One date to a line is how schools publish these, so each line is read by itself.
  const find = () => {
    const seen = new Set<string>(), out = text.split(/\n+/).flatMap((l) => (l.trim() ? parse(l, { today, people: people(s) }) : [])).filter((d) => d.date && d.title && !have.has(d.date + d.title.toLowerCase()) && !seen.has(d.date + d.title) && seen.add(d.date + d.title));
    setList(out.sort((a, b) => a.date.localeCompare(b.date)).map((d) => ({ ...d, on: true, closed: SHUT.test(d.title) })));
  };
  const picked = list?.filter((d) => d.on) || [];
  const add = () => { const ev = picked.map((d) => ({ id: uid(), title: d.title, date: d.date, endDate: d.endDate, start: d.start && d.end > d.start ? d.start : '', end: d.start && d.end > d.start ? d.end : '', place: name.trim(), kid: 'all', who: '', back: '', icon: 'school' as const, needs: d.needs, repeat: 'none' as const, closed: d.closed || undefined, src: 'School dates' })); put('events', ev); say(`Added ${ev.length} ${ev.length === 1 ? 'date' : 'dates'}`, () => remove('events', ev.map((e) => e.id))); router.back(); };
  return (
    <Page bg={T.page} pad={20} foot={list ? <Btn t={picked.length ? `Add ${picked.length} ${picked.length === 1 ? 'date' : 'dates'}` : 'Choose some dates'} disabled={!picked.length} onPress={add} /> : <Btn t="Find the dates" disabled={!text.trim()} onPress={find} />}>
      <Back onPress={() => (list ? setList(null) : router.back())} /><H1>The whole school year, in one go</H1>
      {list ? list.length ? <><Txt c={T.sub}>Untick anything you don’t want. Clubs that run in term time skip the days school is closed.</Txt><Card style={{ backgroundColor: '#fff', paddingVertical: 6 }}>{list.map((d, k) => <Tick key={d.date + d.title} t={d.title} sub={when(d).replace(', all day', '') + (d.closed ? ', school closed' : '')} on={d.on} onPress={() => setList(list.map((x, j) => (j === k ? { ...x, on: !x.on } : x)))} />)}</Card></> : <><Txt>We couldn’t find any new dates in that. Try pasting the list with one date on each line.</Txt><LinkBtn t="Try again" onPress={() => setList(null)} /></>
        : <><Txt c={T.sub}>Copy the term dates from the school’s website or newsletter and paste them here. They’re read on your phone.</Txt><Field label="School name (optional)"><Input style={{ backgroundColor: '#fff' }} value={name} onChangeText={setName} placeholder="St Mary’s" /></Field><Field label="Dates"><Input style={{ backgroundColor: '#fff', height: 220, paddingTop: 14, paddingBottom: 14 }} multiline textAlignVertical="top" value={text} onChangeText={setText} placeholder={'INSET day: Friday 12 February\nHalf-term: Monday 15 to Friday 19 February'} /></Field><View /></>}
    </Page>
  );
}
