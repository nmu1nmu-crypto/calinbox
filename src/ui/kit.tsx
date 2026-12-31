import { type ReactNode, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text as RNText, TextInput, View, useWindowDimensions, type PressableProps, type StyleProp, type TextInputProps, type TextProps, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CalEvent, Occ, Person, Pet, Who } from '../core/types';
import { clock } from '../core/dates';
import { BRAND } from '../brand';
import { forIds, going, list, toggleFor, type For } from '../core/who';
import { people as family, useStore } from '../data/store';
import { EASE, R, T, font, pale } from './theme';
import { READ, useRail, useWide } from './wide';
import { HAIR, ICONS, MARK, STAR, type IconKey } from './paths';

let still = false;
AccessibilityInfo.isReduceMotionEnabled().then((x) => { still = x; }).catch(() => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', (x) => { still = x; });
export const ms = (n: number) => (still ? 0 : n);
const native = Platform.OS !== 'web';

type W = 400 | 500 | 600 | 700 | 800;
export const Txt = ({ s = 16, w = 400, c, l, style, ...p }: TextProps & { s?: number; w?: W; c?: string; l?: number }) => <RNText maxFontSizeMultiplier={1.6} {...p} style={[font(s, w, l), c ? { color: c } : null, style]} />;
export const H1 = ({ children, size = 29, style }: { children: ReactNode; size?: number; style?: TextProps['style'] }) => <Txt accessibilityRole="header" s={size} w={700} l={1.1} style={style}>{children}</Txt>;
export const H2 = ({ children, size = 20, style }: { children: ReactNode; size?: number; style?: TextProps['style'] }) => <Txt accessibilityRole="header" s={size} w={700} l={1.18} style={style}>{children}</Txt>;

export const Icon = ({ n, s = 24, c = T.ink, w = 2.1 }: { n: IconKey; s?: number; c?: string; w?: number }) => (
  <Svg width={s} height={s} viewBox="0 0 24 24" fill="none"><Path d={ICONS[n]} stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" /></Svg>
);
export const Star = ({ s = 24, c = T.ink }: { s?: number; c?: string }) => <Svg width={s} height={s} viewBox="0 0 24 24"><Path d={STAR} fill={c} /></Svg>;
export const Mark = ({ s = 32, c = T.ink }: { s?: number; c?: string }) => <Svg width={s} height={s} viewBox="0 0 32 32"><Path d={MARK} fill={c} fillRule="evenodd" /></Svg>;
export const Wordmark = ({ s = 26 }: { s?: number }) => (
  <View style={[row, { gap: 10 }]} accessible accessibilityLabel={BRAND.name}><Mark s={s * 1.3} /><Txt s={s} w={500}>{BRAND.wordmark[0]}<Txt s={s} w={700}>{BRAND.wordmark[1]}</Txt></Txt></View>
);

type Who_ = { person?: Person; id?: Who; s?: number };
const PetFace = ({ pet, fur }: { pet?: Pet; fur: string }) => {
  const eyes = (y: number, x: number) => [20 - x, 20 + x].map((k) => <Circle key={k} cx={k} cy={y} r={1.8} fill={T.ink} stroke="#fff" strokeWidth={0.6} />);
  if (pet === 'dog') return <>
    <Path d="M20 8c8 0 11 6 11 13s-4 13-11 13S9 28 9 21 12 8 20 8z" fill={fur} />
    {['M13 9C7 8 4 13 4 19c0 5 2 8 4.500 8 3 0 3-4 3.500-8 .3-4 2-7 1-10z', 'M27 9c6-1 9 4 9 10 0 5-2 8-4.500 8-3 0-3-4-3.500-8-.3-4-2-7-1-10z'].map((d) => <G key={d}><Path d={d} fill={fur} /><Path d={d} fill="#2B1B2E" fillOpacity={0.42} /></G>)}
    <Path d="M20 22c5 0 7 2.500 7 5.500S24 33 20 33s-7-2.500-7-5.500 2-5.500 7-5.500z" fill="#fff" fillOpacity={0.85} />{eyes(19, 4.8)}
    <Path d="M17 23.500h6c0 2-1.500 3.200-3 3.200s-3-1.200-3-3.200z" fill={T.ink} /><Path d="M20 26.500v1.700M16.500 28q1.700 2 3.500.2 1.800 1.800 3.500-.2" fill="none" stroke={T.ink} strokeWidth={1.3} strokeLinecap="round" />
  </>;
  if (pet === 'cat') return <>
    <Path d="M8 20L7.500 6.500 17 11h6l9.500-4.500L32 20c1 8-4 13-12 13S7 28 8 20z" fill={fur} /><Path d="M10 14l-.3-4.500 4 2zM30 14l.3-4.500-4 2z" fill="#F2A7A7" />
    <Path d="M20 11.500v4M16.500 12.300l.7 2.700M23.500 12.300l-.7 2.700" stroke="#2B1B2E" strokeOpacity={0.45} strokeWidth={1.5} strokeLinecap="round" />{eyes(20.5, 5.2)}
    <Path d="M20 22.800c4 0 5.500 1.700 5.500 4S23 31 20 31s-5.500-1.900-5.500-4.200 1.500-4 5.500-4z" fill="#fff" fillOpacity={0.85} /><Path d="M18.300 23.800h3.400L20 25.800z" fill={T.ink} />
    <Path d="M20 25.800v1M17.500 27.500q1.300 1.200 2.500-.4 1.200 1.600 2.500.4M12.500 25l-6-1M12.500 27.300l-5.500 1M27.500 25l6-1M27.500 27.300l5.500 1" fill="none" stroke={T.ink} strokeWidth={1.1} strokeLinecap="round" />
  </>;
  return <Path d="M20 19c-5 0-9 5-9 8.800 0 3.400 2.900 4.600 5.400 3.800 2.400-.8 4.800-.8 7.200 0 2.500.8 5.400-.4 5.400-3.800C29 24 25 19 20 19zM15.500 7a3 4 0 1 0 .01 0M24.500 7a3 4 0 1 0 .01 0M8.500 14.500a2.700 3.500 0 1 0 .01 0M31.500 14.500a2.700 3.500 0 1 0 .01 0" fill={T.ink} />;
};
/** A photo if there is one, otherwise a drawing. The name always appears as text nearby, so this is hidden from screen readers. */
export const Face = ({ person, id, s = 44 }: Who_) => {
  const st = useStore(), p = person || (id ? st.t.people[id] : undefined);
  const color = p?.color || (id === 'all' ? T.everyone : T.none), ring = Math.max(1.5, s / 28);
  const box: ViewStyle = { width: s, height: s, borderRadius: s / 2, backgroundColor: color, overflow: 'hidden', borderWidth: ring, borderColor: p?.photo ? color : '#fff', flexShrink: 0 };
  if (p?.photo) return <View style={box} aria-hidden><Image source={{ uri: p.photo }} style={{ width: '100%', height: '100%', borderRadius: s / 2 }} /></View>;
  if (!p) return <View style={[box, center]} aria-hidden><Icon n={id === 'car' ? 'car' : id === 'all' ? 'people' : 'plus'} s={s * 0.55} /></View>;
  if (p.kind === 'pet') return <View style={box} aria-hidden><Svg width="100%" height="100%" viewBox="0 0 40 40"><PetFace pet={p.pet} fur={p.skin} /></Svg></View>;
  return (
    <View style={box} aria-hidden><Svg width="100%" height="100%" viewBox="0 0 40 40">
      <Path d="M8 40c1-6 6-8 12-8s11 2 12 8z" fill="#fff" /><Circle cx={20} cy={22} r={12} fill={p.skin} /><Path d={HAIR[p.hair]} fill="#2B1B2E" fillRule="evenodd" />
      <Circle cx={15.8} cy={22.5} r={1.6} fill={T.ink} /><Circle cx={24.2} cy={22.5} r={1.6} fill={T.ink} /><Path d="M16 27q4 3.5 8 0" fill="none" stroke={T.ink} strokeWidth={1.7} strokeLinecap="round" />
    </Svg></View>
  );
};

export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center' };
export const center: ViewStyle = { alignItems: 'center', justifyContent: 'center' };

export const Tap = ({ style, children, ...p }: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children?: ReactNode }) => (
  <Pressable accessibilityRole="button" {...p} style={({ pressed }) => [style, pressed && !p.disabled ? { opacity: 0.85, transform: [{ scale: 0.98 }] } : null, p.disabled ? { opacity: 0.5 } : null]}>{children}</Pressable>
);
type Tone = 'ink' | 'fog' | 'white' | 'red';
const TONE: Record<Tone, [string, string]> = { ink: [T.ink, '#fff'], fog: [T.fog, T.ink], white: ['#fff', T.ink], red: [T.red, '#fff'] };
export const Btn = ({ t, onPress, tone = 'ink', disabled }: { t: string; onPress: () => void; tone?: Tone; disabled?: boolean }) => (
  <Tap onPress={onPress} disabled={disabled} style={[center, { minHeight: 58, borderRadius: R, backgroundColor: TONE[tone][0], paddingHorizontal: 16, paddingVertical: 10 }]}><Txt s={18} w={700} c={TONE[tone][1]} style={{ textAlign: 'center', letterSpacing: 0 }}>{t}</Txt></Tap>
);
export const Small = ({ t, onPress, tone = 'ink', icon, disabled, style }: { t: string; onPress: () => void; tone?: Tone; icon?: IconKey; disabled?: boolean; style?: StyleProp<ViewStyle> }) => (
  <Tap onPress={onPress} disabled={disabled} style={[row, { minHeight: 44, borderRadius: R, backgroundColor: TONE[tone][0], paddingHorizontal: 18, gap: 8, justifyContent: 'center' }, style]}>{icon ? <Icon n={icon} s={20} c={TONE[tone][1]} /> : null}<Txt s={15} w={700} c={TONE[tone][1]}>{t}</Txt></Tap>
);
export const IconBtn = ({ n, label, onPress, c, s = 24, style, children }: { n: IconKey; label: string; onPress: () => void; c?: string; s?: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) => (
  <Tap onPress={onPress} accessibilityLabel={label} style={[center, { width: 44, height: 44 }, style]}><Icon n={n} s={s} c={c} />{children}</Tap>
);
export const LinkBtn = ({ t, onPress, c }: { t: string; onPress: () => void; c?: string }) => <Tap onPress={onPress} style={{ minHeight: 44, justifyContent: 'center' }}><Txt w={700} c={c}>{t}</Txt></Tap>;

export const Input = ({ style, ...p }: TextInputProps) => <TextInput placeholderTextColor={T.sub} autoCorrect={false} {...p} style={[font(16, 500), { lineHeight: undefined, height: 52, borderRadius: R, backgroundColor: T.fog, paddingHorizontal: 16 }, style]} />;
export const Field = ({ label, children, style }: { label: string; children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ gap: 6 }, style]}><Txt s={15} w={600}>{label}</Txt>{children}</View>;

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ backgroundColor: T.fog, borderRadius: R, paddingHorizontal: 18 }, style]}>{children}</View>;

export const Tick = ({ t, sub, on, onPress, right, strike }: { t: string; sub?: string; on: boolean; onPress: () => void; right?: ReactNode; strike?: boolean }) => (
  <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={sub ? `${t}, ${sub}` : t} onPress={onPress} style={[row, { gap: 12, minHeight: 50, paddingVertical: 6 }]}>
    <View style={[center, { width: 24, height: 24, borderRadius: 4, borderWidth: on ? 0 : 1.5, borderColor: T.off, backgroundColor: on ? T.ink : '#fff' }]}>{on ? <Icon n="check" s={20} c="#fff" w={3} /> : null}</View>
    <View style={{ flex: 1 }}><Txt w={500} style={strike && on ? { textDecorationLine: 'line-through', color: T.sub } : null}>{t}</Txt>{sub ? <Txt s={14} c={T.sub}>{sub}</Txt> : null}</View>{right}
  </Pressable>
);
export const Toggle = ({ label, sub, on, onPress, last }: { label: string; sub?: string; on: boolean; onPress: () => void; last?: boolean }) => (
  <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={label} onPress={onPress} style={[row, { gap: 12, minHeight: 56, paddingVertical: 8 }, last ? null : line]}>
    <View style={{ flex: 1 }}><Txt w={500}>{label}</Txt>{sub ? <Txt s={13} c={T.sub}>{sub}</Txt> : null}</View>
    <View style={{ width: 56, height: 34, borderRadius: 17, padding: 3, backgroundColor: on ? T.ink : T.off, alignItems: on ? 'flex-end' : 'flex-start' }}><View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#fff' }} /></View>
  </Pressable>
);
export const line: ViewStyle = { borderBottomWidth: 1, borderBottomColor: T.line };
export const RowLink = ({ t, v, onPress, c, last }: { t: string; v?: string; onPress: () => void; c?: string; last?: boolean }) => (
  <Tap onPress={onPress} style={[row, { gap: 10, minHeight: 56 }, last ? null : line]}><Txt w={500} c={c} style={{ flex: 1 }}>{t}</Txt>{v ? <Txt c={T.sub} numberOfLines={1} style={{ maxWidth: 170 }}>{v}</Txt> : null}<Icon n="right" s={20} c={T.sub} /></Tap>
);

export const Seg = <K extends string>({ items, value, onChange }: { items: { k: K; t: string }[]; value: K; onChange: (k: K) => void }) => {
  const [w, setW] = useState(0), i = Math.max(0, items.findIndex((x) => x.k === value)), x = useState(() => new Animated.Value(i))[0];
  useEffect(() => { Animated.timing(x, { toValue: i, duration: ms(250), easing: EASE, useNativeDriver: native }).start(); }, [i, x]);
  const cell = Math.max(0, w - 8) / items.length;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ backgroundColor: T.fog, borderRadius: R, padding: 4, flexDirection: 'row' }} accessibilityRole="tablist">
      {w ? <Animated.View style={{ position: 'absolute', left: 4, top: 4, bottom: 4, width: cell, borderRadius: R - 2, backgroundColor: T.ink, transform: [{ translateX: Animated.multiply(x, cell) }] }} /> : null}
      {items.map((v) => <Pressable key={v.k} accessibilityRole="tab" aria-selected={v.k === value} accessibilityState={{ selected: v.k === value }} onPress={() => onChange(v.k)} style={[center, { flex: 1, minHeight: 44 }]}><Txt s={15} w={700} c={v.k === value ? '#fff' : T.ink}>{v.t}</Txt></Pressable>)}
    </View>
  );
};

/** Who's taking this: big faces to tap. */
export const PickWho = ({ ids, value, onChange, h = 92 }: { ids: Who[]; value: Who | Who[]; onChange: (w: Who) => void; h?: number }) => {
  const s = useStore();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{ids.map((id) => { const p = s.t.people[id], on = Array.isArray(value) ? value.includes(id) : id === value; return (
    <Tap key={id} onPress={() => onChange(id)} aria-pressed={on} accessibilityState={{ selected: on }} style={[center, { flexGrow: 1, flexBasis: 92, height: h, borderRadius: R, borderWidth: 3, borderColor: on ? T.ink : 'transparent', backgroundColor: p ? pale(p.color) : T.fog, gap: 4 }]}><Face id={id} s={h > 80 ? 44 : 32} /><Txt s={15} w={700} numberOfLines={1}>{id === 'all' ? 'Everyone' : id === 'car' ? 'Carpool' : p?.label || p?.name}</Txt></Tap>
  ); })}</View>;
};

/** Who it's for: tap as many faces as you like. */
export const PickFor = ({ ids, value, onChange, h = 76 }: { ids: Who[]; value: For; onChange: (f: { kid: Who; also: string[] }) => void; h?: number }) => (
  <View style={{ gap: 8 }}><Txt s={14} c={T.sub}>Choose one or more</Txt><PickWho h={h} ids={[...ids, 'all']} value={forIds(value)} onChange={(id) => onChange(toggleFor(value, id, ids))} /></View>
);
/** Faces of everyone it's for, overlapping when there are several. */
export const Faces = ({ e, s = 34, max = 3 }: { e: For; s?: number; max?: number }) => {
  const ids = forIds(e), more = ids.length - max;
  return <View style={row}>{ids.slice(0, max).map((id, k) => <View key={id} style={{ marginLeft: k ? -s * 0.3 : 0 }}><Face id={id} s={s} /></View>)}{more > 0 ? <Txt s={14} w={700} style={{ marginLeft: 4 }}>+{more}</Txt> : null}</View>;
};
/** One person's plan is in their colour. A plan for several is in the shared colour. */
export const colorFor = (people: Record<string, Person>, e: For) => (forIds(e).length > 1 ? T.everyone : colorOf(people, e.kid));
export const paleFor = (people: Record<string, Person>, e: For, shared: string = T.fog) => (forIds(e).length > 1 || !people[e.kid] ? shared : pale(people[e.kid].color));

export const colorOf = (people: Record<string, Person>, id: Who) => people[id]?.color || T.everyone;

export const whoLine = (s: ReturnType<typeof useStore>, e: CalEvent) => {
  const n = (id: Who) => s.t.people[id]?.label || s.t.people[id]?.name || (id === 'car' ? 'Carpool' : ''), g = going(e, family(s)), names = list(g.all.map((p) => p.name));
  if (!e.start && !e.who) return names ? names + ', all day' : 'All day';
  if (!names) return e.who ? n(e.who) : 'Everyone';
  if (!g.taken.length || (!g.alone && (!e.who || g.all.some((p) => p.id === e.who)))) return names;
  const pet = g.taken.every((p) => p.kind === 'pet');
  return `${names}, ${e.who ? n(e.who) + (e.who === 'car' ? '' : pet ? ' taking' : ' driving') : pet ? 'nobody taking yet' : 'no driver yet'}`;
};
export const EventRow = ({ e, onPress }: { e: Occ; onPress: () => void }) => {
  const s = useStore(), c = colorFor(s.t.people, e);
  return (
    <Tap onPress={onPress} accessibilityLabel={`${e.title}, ${e.start ? clock(e.start) : 'all day'}, ${whoLine(s, e)}`} style={[row, { gap: 12, minHeight: 60, borderRadius: 12, backgroundColor: paleFor(s.t.people, e), paddingVertical: 8, paddingLeft: 10, paddingRight: 14 }]}>
      <View style={[center, { width: 36, height: 36, borderRadius: 10, backgroundColor: c }]}><Icon n={e.icon} s={22} /></View>
      <View style={{ flex: 1 }}><Txt s={17} w={700} l={1.2}>{e.title}</Txt><Txt s={14} w={500}>{whoLine(s, e)}</Txt></View>
      {forIds(e).length > 1 ? <Faces e={e} s={28} /> : null}
      <Txt s={15} w={600}>{e.start ? clock(e.start) : 'All day'}</Txt>
    </Tap>
  );
};

export const Warn = ({ t, box }: { t: string; box?: boolean }) => (
  <View accessibilityRole="alert" style={[{ flexDirection: 'row', gap: 8 }, box ? { backgroundColor: T.warnBg, borderRadius: R, paddingVertical: 14, paddingHorizontal: 16 } : null]}><Icon n="warn" s={box ? 22 : 20} c={T.warn} /><Txt s={box ? 15 : 14} w={600} c={T.warn} style={{ flex: 1 }}>{t}</Txt></View>
);

/** A scrolling page with room for the notch, the keyboard and, on tabs, the bar. */
export const Page = ({ children, bg = T.bg, tabs, foot, gap = 14, pad = 16, head, max = READ }: { children: ReactNode; bg?: string; tabs?: boolean; foot?: ReactNode; gap?: number; pad?: number; head?: ReactNode; max?: number }) => {
  const i = useSafeAreaInsets(), wide = useWide(), rail = useRail();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: bg, paddingLeft: tabs && wide && !rail ? 0 : i.left, paddingRight: tabs && rail ? 0 : i.right }}>
      {head}
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, width: '100%', maxWidth: max, alignSelf: 'center', paddingTop: head ? 0 : Math.max(i.top, 12) + 8, paddingHorizontal: pad, paddingBottom: foot || tabs ? 24 : i.bottom + 24, gap }}>{children}</ScrollView>
      {foot ? <View style={{ width: '100%', maxWidth: max, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 10, paddingBottom: Math.max(i.bottom, 14) + 4, gap: 8, borderTopWidth: bg === T.bg ? 1 : 0, borderTopColor: T.fog }}>{foot}</View> : null}
    </KeyboardAvoidingView>
  );
};
export const Back = ({ onPress, label = 'Back' }: { onPress: () => void; label?: string }) => <IconBtn n="back" s={26} label={label} onPress={onPress} style={{ marginLeft: -10 }} />;

/** A panel that slides up from the bottom. */
export const Sheet = ({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) => {
  const [on, setOn] = useState(open), y = useState(() => new Animated.Value(open ? 0 : 1))[0], i = useSafeAreaInsets(), wide = useWide(), rail = useRail(), size = useWindowDimensions(), tall = size.height > size.width;
  useEffect(() => {
    if (open) setOn(true);
    Animated.timing(y, { toValue: open ? 0 : 1, duration: ms(open ? 400 : 200), easing: EASE, useNativeDriver: native }).start(({ finished }) => { if (finished && !open) setOn(false); });
  }, [open, y]);
  if (!on && !open) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 20 }]} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: T.scrim, opacity: y.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}><Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={onClose} /></Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents="box-none" style={{ flex: 1, justifyContent: wide && !tall ? 'center' : 'flex-end', alignItems: wide && !tall ? 'flex-end' : 'center', padding: wide ? 14 : 0, paddingRight: (wide ? 14 : 0) + rail }}>
        <Animated.View role="dialog" aria-label={title} style={{ width: '100%', maxWidth: wide ? 430 : undefined, maxHeight: '88%', backgroundColor: T.bg, borderTopLeftRadius: R, borderTopRightRadius: R, borderBottomLeftRadius: wide ? R : 0, borderBottomRightRadius: wide ? R : 0, paddingTop: 16, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, 1000] }) }] }}>
          <View style={[row, { paddingLeft: 20, paddingRight: 10 }]}><H2 size={24} style={{ flex: 1 }}>{title}</H2><IconBtn n="x" label="Close" onPress={onClose} /></View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, paddingTop: 12, paddingBottom: Math.max(i.bottom, 16) + 12, gap: 14 }}>{children}</ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
};
export const Tile = ({ n, t, onPress }: { n: IconKey; t: string; onPress: () => void }) => (
  <Tap onPress={onPress} style={{ flexGrow: 1, flexBasis: '45%', minHeight: 104, borderRadius: R, backgroundColor: T.fog, padding: 16, justifyContent: 'space-between', gap: 14 }}><Icon n={n} s={28} /><Txt s={17} w={700} l={1.15}>{t}</Txt></Tap>
);
