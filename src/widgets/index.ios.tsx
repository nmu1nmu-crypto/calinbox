import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { background, containerBackground, cornerRadius, font, foregroundStyle, frame, lineLimit, padding, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import { mins, plus } from '../core/dates';
import { onDay } from '../core/recur';
import { get, getLive, occ } from '../data/store';
import { checkProps, nextProps, todayProps, type CheckProps, type NextProps, type TodayProps } from './props';

// Each function below runs on its own inside the widget, so its colours and sizes are written in place.
const TodayPlan = (p: TodayProps, env: WidgetEnvironment) => {
  'widget';
  const lock = env.widgetFamily === 'accessoryRectangular', small = env.widgetFamily === 'systemSmall', lines = (p.lines || []).slice(0, lock ? 2 : small ? 3 : 4);
  return (
    <VStack alignment="leading" spacing={lock ? 1 : 5} modifiers={[containerBackground('#FFFFFF', 'widget'), widgetURL('calinbox:///today')]}>
      <Text modifiers={[font({ size: lock ? 13 : 17, weight: 'bold' }), ...(lock ? [] : [foregroundStyle('#14211D')])]}>{p.day}</Text>
      {lines.length ? lines.map((e, k) => lock ? <Text key={k} modifiers={[font({ size: 13 }), lineLimit(1)]}>{`${e.s} ${e.t}`}</Text> : (
        <HStack key={k} spacing={6} modifiers={[padding({ horizontal: 9, vertical: 5 }), background(e.c), cornerRadius(9)]}>
          <Text modifiers={[font({ size: 14, weight: 'bold' }), foregroundStyle('#14211D'), lineLimit(1)]}>{small ? e.t : e.who ? `${e.who}, ${e.t}` : e.t}</Text><Spacer /><Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle('#14211D'), lineLimit(1)]}>{e.s}</Text>
        </HStack>)) : <Text modifiers={[font({ size: 14 }), ...(lock ? [] : [foregroundStyle('#51605B')])]}>Nothing planned</Text>}
      {lock ? null : <Spacer />}
    </VStack>
  );
};
const NextUp = (p: NextProps, env: WidgetEnvironment) => {
  'widget';
  const lock = env.widgetFamily === 'accessoryRectangular', ink = lock ? [] : [foregroundStyle('#14211D')];
  if (env.widgetFamily === 'accessoryInline') return <Text modifiers={[widgetURL('calinbox:///today')]}>{`${p.when} ${p.title}`}</Text>;
  return (
    <VStack alignment="leading" spacing={2} modifiers={[frame({ maxWidth: 10000, alignment: 'leading' }), containerBackground(p.c || '#DDE5E1', 'widget'), widgetURL('calinbox:///today')]}>
      {lock ? null : <Spacer />}
      <Text modifiers={[font({ size: lock ? 13 : 14, weight: 'semibold' }), ...ink]}>{p.when}</Text><Text modifiers={[font({ size: lock ? 15 : 22, weight: 'bold' }), lineLimit(2), ...ink]}>{p.title}</Text><Text modifiers={[font({ size: 13 }), lineLimit(1), ...ink]}>{p.note}</Text>
    </VStack>
  );
};
const ToCheck = (p: CheckProps, env: WidgetEnvironment) => {
  'widget';
  if (env.widgetFamily === 'accessoryCircular') return <Text modifiers={[font({ size: 24, weight: 'bold' }), widgetURL('calinbox:///inbox')]}>{p.n}</Text>;
  return (
    <VStack alignment="leading" spacing={2} modifiers={[frame({ maxWidth: 10000, alignment: 'leading' }), containerBackground('#14211D', 'widget'), widgetURL('calinbox:///inbox')]}>
      <Spacer /><Text modifiers={[font({ size: 48, weight: 'bold' }), foregroundStyle('#FFFFFF')]}>{p.n}</Text><Text modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle('#FFFFFF')]}>{p.t}</Text>
    </VStack>
  );
};
const today = createWidget('TodayPlan', TodayPlan), next = createWidget('NextUp', NextUp), check = createWidget('ToCheck', ToCheck);

const at = (d: string, m = 0) => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8), 0, m);
/** Lines up the next three days, so the widgets stay right even if the app isn't opened. */
export const updateWidgets = () => {
  try {
    const s = get(), t0 = getLive().today, days = [0, 1, 2].map((k) => plus(t0, k)), now = new Date();
    today.updateTimeline(days.map((d, k) => ({ date: k ? at(d) : now, props: todayProps(s, d) })));
    const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, all = occ(s, t0, days[2]);
    next.updateTimeline([{ date: now, props: nextProps(s, t0, hm) }, ...days.flatMap((d, k) => [...(k ? [{ date: at(d), props: nextProps(s, d, '') }] : []), ...onDay(all, d).filter((e) => e.start && at(d, mins(e.start)) > now).map((e) => ({ date: at(d, mins(e.start)), props: nextProps(s, d, e.start) }))])]);
    check.updateSnapshot(checkProps(s));
  } catch { /* a widget problem must never stop the app */ }
};
