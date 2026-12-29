import { View } from 'react-native';
import { clock, dayName, plus } from '../core/dates';
import type { Ask, Occ } from '../core/types';
import { answerAsk, askLine, label, useLive, useStore } from '../data/store';
import { Face, H2, Small, Tap, Txt, colorOf, row } from './kit';
import { R, pale } from './theme';

/** A question waiting for this person's answer. */
export const AskCard = ({ a, o, onOpen }: { a: Ask; o: Occ; onOpen?: () => void }) => {
  const s = useStore(), { today } = useLive(), at = a.leg === 'who' ? o.start : o.end || o.start, day = o.date === today ? 'today' : o.date === plus(today, 1) ? 'tomorrow' : `on ${dayName(o.date)}`;
  return (
    <View role="article" accessibilityLabel={`${label(s, a.from)} asks: ${askLine(s, a, o)}`} style={{ borderRadius: R, backgroundColor: pale(colorOf(s.t.people, o.kid)), padding: 16, gap: 12 }}>
      <Tap accessibilityLabel={onOpen ? `Open ${o.title}` : undefined} accessibilityRole={onOpen ? 'button' : 'none'} onPress={onOpen} style={[row, { gap: 12 }]}><Face id={a.from} s={48} /><View style={{ flex: 1 }}><Txt s={14} w={600}>{label(s, a.from)} asks</Txt><H2 size={22}>{askLine(s, a, o)}</H2><Txt s={15} w={500}>{o.title}, {day}{at ? ` at ${clock(at)}` : ''}</Txt></View></Tap>
      <View style={[row, { gap: 8 }]}><Small tone="white" t="I can’t" onPress={() => answerAsk(a.id, false)} style={{ flex: 1 }} /><Small t="Yes, I can" onPress={() => answerAsk(a.id, true)} style={{ flex: 1 }} /></View>
    </View>
  );
};
