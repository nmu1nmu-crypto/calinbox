import { createElement } from 'react';
import { R, T, font } from './theme';
import type { DateFieldProps } from './DateField';

export const DateField = ({ mode, value, onChange, missing, label }: DateFieldProps) =>
  createElement('input', { type: mode, value, 'aria-label': label, onChange: (e: any) => onChange(e.target.value), style: { ...(font(16, 500) as object), fontVariant: undefined, lineHeight: undefined, boxSizing: 'border-box', width: '100%', minWidth: 0, height: 52, border: 0, borderRadius: R, background: missing ? T.warnBg : T.fog, padding: '0 14px' } });
