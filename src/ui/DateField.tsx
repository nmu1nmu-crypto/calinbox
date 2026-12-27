import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { clock, dayLong, hhmm, localToday, mins, ymd } from '../core/dates';
import { R, T } from './theme';
import { Tap, Txt } from './kit';

export interface DateFieldProps { mode: 'date' | 'time'; value: string; onChange: (v: string) => void; missing?: boolean; label: string }
export const DateField = ({ mode, value, onChange, missing, label }: DateFieldProps) => {
  const [open, setOpen] = useState(false);
  const base = mode === 'date' ? value || localToday() : localToday(), m = mode === 'time' ? mins(value || '16:00') : 720;
  const at = new Date(Number(base.slice(0, 4)), Number(base.slice(5, 7)) - 1, Number(base.slice(8)), Math.floor(m / 60), m % 60);
  const text = value ? (mode === 'date' ? dayLong(value) + ' ' + value.slice(0, 4) : clock(value)) : mode === 'date' ? 'Choose a date' : 'Choose';
  return (
    <View>
      <Tap accessibilityLabel={`${label}: ${text}`} onPress={() => setOpen(!open)} style={{ height: 52, borderRadius: R, backgroundColor: missing ? T.warnBg : T.fog, paddingHorizontal: 16, justifyContent: 'center' }}><Txt w={500} c={value ? T.ink : missing ? T.warn : T.sub} numberOfLines={1}>{text}</Txt></Tap>
      {open ? <DateTimePicker mode={mode} value={at} display={Platform.OS === 'ios' ? (mode === 'date' ? 'inline' : 'spinner') : 'default'} minuteInterval={5} accentColor={T.ink} themeVariant="light" locale="en-GB"
        onChange={(e, d) => { if (Platform.OS !== 'ios') setOpen(false); if (e.type !== 'dismissed' && d) { onChange(mode === 'date' ? ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()) : hhmm(d.getHours() * 60 + d.getMinutes())); if (mode === 'date') setOpen(false); } }} /> : null}
    </View>
  );
};
