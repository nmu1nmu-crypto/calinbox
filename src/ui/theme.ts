import { Easing, Platform, type TextStyle } from 'react-native';

/** Look 1, "Side by side". Bright colours only ever mean a person. */
export const T = {
  bg: '#FFFFFF', ink: '#14211D', sub: '#51605B', line: '#DCE3E0', fog: '#F1F4F3', tint: '#E9EFEC', page: '#EDF1EF',
  warn: '#8A2E0B', warnBg: '#FFE7DA', red: '#B3202A', off: '#7B8984', tabOff: '#5D6B66', scrim: 'rgba(20,33,29,.5)', everyone: '#DDE5E1', none: '#E3E8E6',
};
export const PEOPLE_COLORS = { blue: '#86B8FF', coral: '#FF9C86', yellow: '#FFCF4A', green: '#74D9AC', violet: '#BBA6FF', orange: '#FFA94D', pink: '#FFA6D6', sky: '#7ADCE8' };
export const SWATCHES = Object.entries(PEOPLE_COLORS).map(([k, c]) => ({ name: k.charAt(0).toUpperCase() + k.slice(1), c }));
export const SKIN = ['#F2C9A5', '#D99A6C', '#A9683F', '#6E4128'];
export const FUR = ['#C98B52', '#EBC691', '#7A4A2E', '#4A4446', '#F6EFE6', '#B4B2B5'];
export const R = 14;
export const EASE = Easing.bezier(0.22, 1, 0.36, 1);

/** A pale version of a person's colour, for large areas: 42% over white. */
export const pale = (h: string) => '#' + [1, 3, 5].map((k) => Math.round(255 - (255 - parseInt(h.slice(k, k + 2), 16)) * 0.42).toString(16).padStart(2, '0')).join('');

const FAMILY: Record<number, string> = { 400: 'Onest_400Regular', 500: 'Onest_500Medium', 600: 'Onest_600SemiBold', 700: 'Onest_700Bold', 800: 'Onest_800ExtraBold' };
export const font = (size: number, weight: 400 | 500 | 600 | 700 | 800 = 400, line = 1.35, more: TextStyle = {}): TextStyle => ({
  fontFamily: FAMILY[weight], fontSize: size, lineHeight: Math.round(size * line), color: T.ink, fontVariant: ['tabular-nums'],
  ...(size >= 20 ? { letterSpacing: -0.02 * size } : {}), ...more,
});
export const shadow = Platform.select({ web: { boxShadow: '0 10px 28px rgba(20,33,29,.18)' } as object, default: { shadowColor: '#14211D', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 8 } });
