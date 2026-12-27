import { Column, Row, Text } from '@expo/ui/jetpack-compose';
import { background, clip, fillMaxSize, fillMaxWidth, openURL, padding, Shapes, weight } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import { localTime } from '../core/dates';
import { get, getLive } from '../data/store';
import { checkProps, nextProps, todayProps, type CheckProps, type NextProps, type TodayProps } from './props';

// Each function below runs on its own inside the widget, so its colours and sizes are written in place.
const TodayPlan = (p: TodayProps) => {
  'widget';
  return (
    <Column verticalArrangement={{ spacedBy: 6 }} modifiers={[fillMaxSize(), background('#FFFFFF'), padding(14, 14, 14, 14), openURL('calinbox:///today')]}>
      <Text color="#14211D" style={{ fontSize: 17, fontWeight: '700' }}>{p.day}</Text>
      {(p.lines || []).length ? p.lines.map((e, k) => (
        <Row key={k} modifiers={[fillMaxWidth(), clip(Shapes.RoundedCorner(9)), background(e.c), padding(9, 6, 9, 6)]}><Text color="#14211D" maxLines={1} modifiers={[weight(1)]} style={{ fontSize: 14, fontWeight: '700' }}>{e.who ? `${e.who}, ${e.t}` : e.t}</Text><Text color="#14211D" style={{ fontSize: 13, fontWeight: '600' }}>{e.s}</Text></Row>
      )) : <Text color="#51605B" style={{ fontSize: 14 }}>Nothing planned</Text>}
    </Column>
  );
};
const NextUp = (p: NextProps) => {
  'widget';
  return (
    <Column verticalArrangement="bottom" modifiers={[fillMaxSize(), background(p.c || '#DDE5E1'), padding(14, 14, 14, 14), openURL('calinbox:///today')]}>
      <Text color="#14211D" style={{ fontSize: 14, fontWeight: '600' }}>{p.when}</Text><Text color="#14211D" maxLines={2} style={{ fontSize: 21, fontWeight: '700' }}>{p.title}</Text><Text color="#14211D" maxLines={1} style={{ fontSize: 13 }}>{p.note}</Text>
    </Column>
  );
};
const ToCheck = (p: CheckProps) => {
  'widget';
  return <Column verticalArrangement="bottom" modifiers={[fillMaxSize(), background('#14211D'), padding(14, 14, 14, 14), openURL('calinbox:///inbox')]}><Text color="#FFFFFF" style={{ fontSize: 46, fontWeight: '700' }}>{p.n}</Text><Text color="#FFFFFF" style={{ fontSize: 15, fontWeight: '600' }}>{p.t}</Text></Column>;
};
const today = createWidget('TodayPlan', TodayPlan), next = createWidget('NextUp', NextUp), check = createWidget('ToCheck', ToCheck);

export const updateWidgets = () => {
  try { const s = get(), d = getLive().today; today.updateSnapshot(todayProps(s, d)); next.updateSnapshot(nextProps(s, d, localTime())); check.updateSnapshot(checkProps(s)); } catch { /* a widget problem must never stop the app */ }
};
