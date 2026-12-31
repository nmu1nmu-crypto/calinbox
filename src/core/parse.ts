/**
 * Finds events in school, club and party messages using ordinary code: no AI and no network.
 * It is the only reader on older phones, and it double-checks the phone's built-in AI on newer ones.
 */
import type { Draft, IconName, Person, Who } from './types';
import { chatParts, type ChatPart } from './chat';
import { setFor } from './who';
import { DOW, MON, diff, dow, hhmm, mins, plus, valid, ymd } from './dates';

export interface Ctx {
  today: string;
  people: Pick<Person, 'id' | 'name' | 'label' | 'kind' | 'pet'>[];
  me?: Who;
  /** Which child a sender usually writes about, learnt from what was approved before. */
  hints?: Record<string, Who>;
  src?: string;
}
interface Span { i: number; j: number }
export interface DateHit extends Span { date: string; endDate?: string; note?: string; replyBy?: boolean; old?: boolean }
export interface TimeHit extends Span { start: string; end: string; role: 'start' | 'end' | 'range' | ''; }

const MONTH = MON.map((m) => m.slice(0, 3).toLowerCase()).map((s, k) => (k === 8 ? 'sept?(?:ember)?' : s + `(?:${MON[k].slice(3).toLowerCase()})?`)).join('|');
const DAY = '(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:s|nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)';
const dowOf = (s: string) => DOW.findIndex((d) => d.slice(0, 3).toLowerCase() === s.slice(0, 3).toLowerCase());
const monOf = (s: string) => MON.findIndex((d) => d.slice(0, 3).toLowerCase() === s.slice(0, 3).toLowerCase()) + 1;

export const tidy = (s: string) => s
  .replace(/\r\n?/g, '\n').replace(/[\u2018\u2019\u02BC]/g, "'").replace(/[\u201C\u201D]/g, '"')
  .replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[\u00A0\u2007\u202F]/g, ' ').replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '')
  .replace(/[*_~]{1,2}(?=\S)([^*_~\n]+)[*_~]{1,2}/g, '$1');

/** Removes chat headers and email plumbing. The date in a chat header says when "tomorrow" was. */
export const unwrap = (raw: string, today: string): { text: string; ref: string; subject: string } => {
  let ref = today, subject = '';
  const out: string[] = [];
  for (const line of tidy(raw).split('\n')) {
    const m = line.match(/^\s*\[?(\d{1,2})\/(\d{1,2})\/(\d{2,4}),? \d{1,2}:\d{2}(?::\d{2})?(?: ?[ap]m)?\]?(?: -)? ([^:]{1,40}): (.*)$/i);
    if (m) {
      const y = Number(m[3]) + (m[3].length < 4 ? 2000 : 0);
      if (valid(y, +m[2], +m[1])) ref = ymd(y, +m[2], +m[1]);
      out.push(m[5]); continue;
    }
    const h = line.match(/^\s*(?:>\s*)*(from|to|cc|sent|date|subject|reply-to)\s*:\s*(.*)$/i);
    if (h && !/^date$/i.test(h[1])) { if (/^subject$/i.test(h[1])) subject = h[2].replace(/^((fwd?|re)\s*:\s*)+/i, '').trim(); continue; }
    // An email's own "Date:" header carries a clock time and a year; an event's rarely has both.
    if (h && /\d{4}.*\d{1,2}:\d{2}/.test(h[2])) continue;
    if (/^\s*-{2,}\s*(forwarded message|original message)?/i.test(line) && !/\w{3,}.*\d/.test(line.replace(/forwarded message|original message/i, ''))) continue;
    if (/^\s*(sent from my|unsubscribe|this email (and|is)|confidential)/i.test(line)) break;
    out.push(line.replace(/^\s*(>\s*)+/, ''));
  }
  return { text: out.join('\n').trim(), ref: ref > today ? today : ref, subject };
};

// ---------------------------------------------------------------- dates
const near = (m: number, d: number, today: string) => {
  const y = Number(today.slice(0, 4));
  for (const k of [y, y + 1, y + 2, y + 3, y + 4]) if (valid(k, m, d) && diff(ymd(k, m, d), today) <= 31) return ymd(k, m, d);
  return '';
};
const nextDow = (w: number, today: string, min = 0) => plus(today, ((w - dow(today) + 7 - min) % 7) + min);

const NAMED: [RegExp, number, number][] = [
  [/\bnew year'?s'? eve\b|\bnye\b/gi, 12, 31], [/\bnew year'?s'? day\b/gi, 1, 1],
  [/\b(?:christmas|xmas) eve\b/gi, 12, 24], [/\b(?:christmas|xmas) day\b/gi, 12, 25], [/\bboxing day\b/gi, 12, 26],
];
/** A slip such as "32 December". */
const badDate = (text: string) => {
  for (const m of text.matchAll(new RegExp(`\\b(?:(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH})|(${MONTH})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?)\\b(?!\\s*(?::|\\.\\d|am|pm))`, 'gi'))) {
    const d = +(m[1] || m[4]), mo = monOf(m[2] || m[3]);
    if (d > 0 && !valid(2028, mo, d)) return { i: m.index, words: `${d} ${MON[mo - 1]}` };
  }
  return undefined;
};

export const findDates = (text: string, today: string): DateHit[] => {
  const hits: DateHit[] = [];
  const add = (i: number, len: number, h: Omit<DateHit, 'i' | 'j'>) => {
    if (!h.date || hits.some((x) => i < x.j && i + len > x.i)) return;
    hits.push({ i, j: i + len, ...h });
  };
  const scan = (re: RegExp, f: (m: RegExpExecArray) => Omit<DateHit, 'i' | 'j'> | null) => {
    for (let m; (m = re.exec(text)); ) { const h = f(m); if (h) add(m.index, m[0].length, h); }
  };
  const check = (date: string, day?: string) => {
    if (!day || !date || dow(date) === dowOf(day)) return undefined;
    return `The message says ${DOW[dowOf(day)]}, but ${Number(date.slice(8))} ${MON[Number(date.slice(5, 7)) - 1]} is a ${DOW[dow(date)]}. Check the date.`;
  };
  const year = (y?: string) => (y ? Number(y) + (y.length < 4 ? 2000 : 0) : 0);
  const full = (d: string, mo: number, y?: string) => (y ? (valid(year(y), mo, +d) ? ymd(year(y), mo, +d) : '') : near(mo, +d, today));
  const ORD = '(?:st|nd|rd|th)?';
  const SEP = '\\s*(?:-|to|until|till|through|and)\\s*';

  // Mon 15 to Fri 19 Feb, 15-19 February, 15 Feb to 1 March
  scan(new RegExp(`\\b(?:(${DAY})\\.?,?\\s+)?(?:the\\s+)?(\\d{1,2})${ORD}(?:\\s+(?:of\\s+)?(${MONTH}))?${SEP}(?:(${DAY})\\.?,?\\s+)?(?:the\\s+)?(\\d{1,2})${ORD}\\s+(?:of\\s+)?(${MONTH})\\b\\.?,?(?:\\s+(20\\d{2}))?`, 'gi'), (m) => {
    if (/\b(?:moved|changed|rescheduled|postponed)\b[^.\n]{0,20}\bfrom\s*$/i.test(text.slice(0, m.index))) return null;
    const end = full(m[5], monOf(m[6]), m[7]); if (!end) return null;
    let date = full(m[2], m[3] ? monOf(m[3]) : monOf(m[6]), m[7] || end.slice(0, 4));
    if (date > end) date = ymd(Number(date.slice(0, 4)) - 1, Number(date.slice(5, 7)), Number(date.slice(8)));
    return diff(date, end) > 0 && diff(date, end) < 100 ? { date, endDate: end, note: check(date, m[1]) || check(end, m[4]) } : null;
  });
  // Saturday 23rd January 2027
  scan(new RegExp(`\\b(?:(${DAY})\\.?,?\\s*)?(?:the\\s+)?\\b(\\d{1,2})${ORD}\\s*(?:of\\s+)?(${MONTH})\\b\\.?(?:,?\\s*(20\\d{2}|'\\d{2}))?`, 'gi'), (m) => {
    const date = full(m[2], monOf(m[3]), m[4]?.replace("'", '')); return date ? { date, note: check(date, m[1]) } : null;
  });
  // January 23rd
  scan(new RegExp(`\\b(?:(${DAY})\\.?,?\\s*)?\\b(${MONTH})\\.?\\s+(\\d{1,2})${ORD}\\b(?!\\s*(?::|\\.\\d|am|pm))(?:,?\\s*(20\\d{2}))?`, 'gi'), (m) => {
    const date = full(m[3], monOf(m[2]), m[4]); return date ? { date, note: check(date, m[1]) } : null;
  });
  scan(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, (m) => (valid(+m[1], +m[2], +m[3]) ? { date: `${m[1]}-${m[2]}-${m[3]}` } : null));
  // 23/01/27, 23/1. Day first, as in the UK.
  scan(new RegExp(`(?:\\b(${DAY})\\.?,?\\s*)?(?<![\\d/£$.])(\\d{1,2})(?:/(\\d{1,2})(?:/(20\\d{2}|\\d{2}))?|\\.(\\d{1,2})\\.(20\\d{2}|\\d{2}))(?![\\d/])`, 'gi'), (m) => {
    const mo = +(m[3] || m[5]), y = m[4] || m[6];
    if (mo < 1 || mo > 12 || +m[2] < 1 || +m[2] > 31) return null;
    if (!y && !m[1] && /^\s*(?:tsp|tbsp|cup|of|price|term|hour|full|empty)/i.test(text.slice(m.index + m[0].length))) return null;
    const date = full(m[2], mo, y); return date ? { date, note: check(date, m[1]) } : null;
  });
  // Thurs 14th, Thursday the 14th, the 14th
  const noMonth = (d: number, w?: number) => {
    if (d < 1 || d > 31) return '';
    for (let k = 0, x = today; k < 200; k++, x = plus(x, 1)) if (Number(x.slice(8)) === d && (w === undefined || dow(x) === w)) return x;
    return '';
  };
  scan(new RegExp(`\\b(${DAY})\\.?,?\\s+(?:the\\s+)?(\\d{1,2})(st|nd|rd|th)?\\b(?!\\s*(?:[:.]\\d|am\\b|pm\\b|-\\s*\\d|to\\s+\\d|noon|o'clock|children|kids|places|people|spaces))`, 'gi'), (m) => {
    const w = dowOf(m[1]); let date = noMonth(+m[2]);
    if (!date) return null;
    if (dow(date) === w) return { date };
    const far = noMonth(+m[2], w);
    // A matching weekday months away usually means a slip in the message, not a date months away.
    if (far && diff(today, far) < 62) return { date: far };
    return m[3] ? { date, note: check(date, m[1]) } : null;
  });
  scan(/\b(?:on\s+)?the\s+(\d{1,2})(?:st|nd|rd|th)\b/gi, (m) => { const date = noMonth(+m[1]); return date ? { date } : null; });
  for (const [re, m, d] of NAMED) scan(re, () => ({ date: near(m, d, today) }));
  scan(/\b(day after tomorrow|today|tonight|this (?:morning|afternoon|evening)|tomorrow|tmrw|tmw|tomoz)\b/gi, (m) => ({ date: plus(today, /^day/i.test(m[1]) ? 2 : /^(tom|tm)/i.test(m[1]) ? 1 : 0) }));
  scan(new RegExp(`\\b(?:(this|next|on|coming)\\s+)?(${DAY})\\b(\\s+week\\b)?`, 'gi'), (m) => {
    // "Mondays" and "sun hat" are not dates, and "sat" or "sun" alone need a capital or a companion word.
    if (/^(sat|sun|wed|mon|fri)$/i.test(m[2]) && m[2][0] === m[2][0].toLowerCase() && !m[1]) return null;
    if (/^sun$/i.test(m[2]) && /^\s*(hat|cream|screen|block)/i.test(text.slice(m.index + m[0].length))) return null;
    const w = dowOf(m[2]); let date = nextDow(w, today, 0), note: string | undefined;
    if (m[3]) date = plus(nextDow(w, today, 1), 7);
    else if (/next/i.test(m[1] || '')) {
      const soon = nextDow(w, today, 1), wk = plus(today, 7 - ((dow(today) + 6) % 7));
      date = soon >= wk ? soon : plus(soon, 7);
      if (date !== soon) note = `“Next ${DOW[w]}” could mean this week or next week. Check the date.`;
    }
    return { date, note };
  });
  hits.sort((a, b) => a.i - b.i);
  // Reply-by dates are reminders, not the event. "Moved from" dates are the old plan.
  for (const h of hits) {
    const lead = text.slice(Math.max(0, h.i - 60), h.i).split(/[.!?\n]/).pop() || '';
    h.replyBy = /\b(rsvp|reply|respond|let (?:me|us) know|return(?:ed)?(?: (?:the )?(?:form|slip)s?)?|book(?:ings?)?(?! (?:day|week|fair|club))|booked(?! (?:in|for|on|at)\b)|sign up|pay(?:ment)?|deadline|due(?! (?:his|her|its|their|an?|for)\b)|order(?:s|ed)?|consent|hand(?:ed)? in|closes?|register)\b[^.!?\n]*\b(by|before|until|on|is|no later than)\b[^.!?\n]{0,14}$/i.test(lead)
      || /\b(by|before|no later than)\s+(?:the end of\s+)?$/i.test(lead) && /\b(rsvp|repl|respond|know|return|book|sign|pay|order|form|slip|confirm)/i.test(lead);
    h.old = /\b(moved from|instead of|not|was(?: on)?|originally(?: on)?|rather than|changed from|postponed from|cancelled from|rescheduled from)\s+(?:on\s+)?$/i.test(lead);
  }
  return hits;
};

// ---------------------------------------------------------------- times
const to24 = (h: number, m: number, ap: string, guess: 'am' | 'pm' | '') => {
  if (h > 23 || m > 59) return -1;
  if (ap) return h > 12 ? h * 60 + m : ((h % 12) + (ap === 'pm' ? 12 : 0)) * 60 + m;
  if (h >= 13 || h === 0) return h * 60 + m;
  if (guess) return ((h % 12) + (guess === 'pm' ? 12 : 0)) * 60 + m;
  // With no am or pm, 7 to 11 is a morning and 12 to 6 an afternoon.
  return (h >= 7 && h <= 11 ? h : (h % 12) + 12) * 60 + m;
};
const apOf = (s?: string) => (s ? (s.toLowerCase().startsWith('a') ? 'am' : 'pm') : '');
const AP = '(a\\.?m\\b\\.?|p\\.?m\\b\\.?)';

export const findTimes = (text: string, dates: Span[] = []): TimeHit[] => {
  const hits: TimeHit[] = [];
  const evening = /\b(evening|tonight|bedtime|after school|afternoon)\b/i.test(text);
  const free = (i: number, j: number) => !hits.some((x) => i < x.j && j > x.i) && !dates.some((x) => i < x.j && j > x.i);
  const T = `(\\d{1,2})(?:\\s?[:.]\\s?(\\d{2}))?\\s?(?:${AP}|(o'clock))?`;
  const words = text.replace(/\b(12\s*)?(noon|midday)\b/gi, (m) => '12pm'.padEnd(m.length)).replace(/\b(12\s*)?midnight\b/gi, (m) => '12am'.padEnd(m.length));
  const bad = (i: number, j: number) => /[£$€#\d/]$|\b(year|yr|class|age[sd]?|under|room|field|pitch|court|studio|ks|u|no\.?|number|group|team|page|form)\s?$/i.test(words.slice(Math.max(0, i - 8), i)) || /^(\s?(?:%|p\b|kg|km|miles?|years?|yrs?|year[- ]olds|children|kids|people|places|spaces|weeks?|days?|mins?\b|minutes|hours?|hrs?|st\b|nd\b|rd\b|th\b|x\b|\/)|\d)/i.test(words.slice(j));
  // 9:30 to 11, 5pm-6.15, from 10 until 12
  const range = new RegExp(`(?<![\\d£$€:/.])${T}\\s*(?:-|to|until|till|til|through|finishing at|ending at|ends? at|and finish(?:es)? at|and)\\s*(?:about\\s+|around\\s+)?${T}(?![\\d/:])`, 'gi');
  for (let m; (m = range.exec(words)); ) {
    const [i, j] = [m.index, m.index + m[0].trimEnd().length];
    if (/\d\s*(?:[ap]\.?m\.?)?\s*and\s*\d/i.test(m[0]) && !/\bbetween\s*$/i.test(words.slice(0, i))) continue;
    const a1 = apOf(m[3]), a2 = apOf(m[7]);
    const sure = m[2] || m[6] || a1 || a2 || m[4] || m[8] || /\b(from|at|between|time:?)\s*$/i.test(words.slice(Math.max(0, i - 9), i)) || (dates.some((d) => i - d.j >= 0 && i - d.j < 4));
    if (!sure || !free(i, j) || bad(i, j)) continue;
    const h1 = +m[1], h2 = +m[5], m1 = +(m[2] || 0), m2 = +(m[6] || 0);
    let s: number, e: number;
    if (a1) { s = to24(h1, m1, a1, ''); e = to24(h2, m2, a2, a1 as 'am'); if (!a2 && e <= s) e = to24(h2, m2, 'pm', ''); }
    else if (a2) { e = to24(h2, m2, a2, ''); s = to24(h1, m1, a2, ''); if (s >= e) s = to24(h1, m1, 'am', ''); }
    else { s = to24(h1, m1, '', evening && h1 >= 5 && h1 < 12 && !(h1 >= 8) ? 'pm' : ''); e = to24(h2, m2, '', s >= 720 ? 'pm' : ''); if (e <= s && e + 720 < 1440) e += 720; }
    if (s < 0 || e < 0 || e <= s) continue;
    hits.push({ i, j, start: hhmm(s), end: hhmm(e), role: 'range' });
  }
  const one = new RegExp(`(?<![\\d£$€:/.])${T}(?![\\d/:])`, 'gi');
  for (let m; (m = one.exec(words)); ) {
    const i = m.index, j = i + m[0].trimEnd().length, lead = words.slice(Math.max(0, i - 34), i), ap = apOf(m[3]);
    if (!free(i, j) || bad(i, j)) continue;
    const cue = /\b(at|from|by|until|till?|before|after|around|about|for|time:?|starts?:?|begins?|finish(?:es|ing)?|ends?:?|off:?|open:?|back|arriv(?:e|al|ing)|meet(?:ing)?|leav(?:e|es|ing)|depart(?:s|ing)?|ko|@)\s*$|@\s*$/i.test(lead) || /^\s*(?:start|kick|ko\b|sharp|prompt)/i.test(words.slice(j));
    if (!ap && !m[4] && !(m[2] && (cue || words[i + m[1].length] === ':' || dates.some((d) => Math.abs(i - d.j) < 3))) && !(cue && !/\bfor\s*$|\babout\s*$|\baround\s*$/i.test(lead) && +m[1] >= 1 && +m[1] <= 12 && /^\s*($|[.,!?;)\n]|for\b|and\b|on\b|please|sharp|tomorrow|in\b|at\b|-)/i.test(words.slice(j)))) continue;
    let t = to24(+m[1], +(m[2] || 0), ap, evening && +m[1] >= 5 && +m[1] <= 9 ? 'pm' : '');
    if (t < 0) continue;
    // "7pm for 7.30 start": the second time is in the same half of the day.
    const prev = hits.filter((h) => h.i < i).pop();
    if (!ap && prev && mins(prev.start) >= 720 && t < 720 && t + 720 >= mins(prev.start)) t += 720;
    const role = /\b(until|till|til|ends?|ending|finish(?:es|ing)?|back|returns?|returning|collect(?:ion|ed)?|pick(?:ed)?[ -]?up|home(?! to)|finish time)\b[^.\n]{0,22}$/i.test(lead) ? 'end' : /\b(from|starts?|begins?|kick[ -]?off|ko|meet(?:ing)?|arrive|arrival|leav(?:es|ing)|departs?|doors|drop[ -]?off|at|@)[^.\n]{0,14}$/i.test(lead) ? 'start' : '';
    hits.push({ i, j, start: hhmm(t), end: '', role });
  }
  return hits.sort((a, b) => a.i - b.i);
};

const pickTimes = (text: string, dates: Span[]) => {
  const hits = findTimes(text, dates).filter((h) => !/\b(call|ring|phone|office|open(?:s)? (?:from|until))\b[^.\n]{0,20}$/i.test(text.slice(Math.max(0, h.i - 34), h.i)));
  let start = '', end = '';
  const range = hits.find((h) => h.role === 'range');
  const early = hits.find((h) => h.role !== 'end' && h.role !== 'range' && (!range || h.i < range.i) && /\b(meet|arriv|drop[ -]?off|be there)/i.test(text.slice(Math.max(0, h.i - 26), h.i)));
  if (range) { start = range.start; end = range.end; if (early && early.start < start) start = early.start; }
  else {
    const singles = hits.filter((h) => h.role !== 'end'), last = hits.filter((h) => h.role === 'end');
    if (singles.length) start = singles.map((h) => h.start).reduce((a, b) => (b < a ? b : a));
    if (last.length) end = last[last.length - 1].start;
    if (!end && singles.length === 2 && singles[1].start > singles[0].start && /^\s*(?:-|to|,)?\s*$/.test(text.slice(singles[0].j, singles[1].i))) end = singles[1].start;
    if (end && start && end <= start) { const e = mins(end) + 720; end = e < 1440 && mins(end) < 720 ? hhmm(e) : ''; }
  }
  const dur = text.match(/\b(?:for|lasts?|lasting|approx(?:imately)?\.?|about|around)\s+(?:about |around |approx\.? )?(\d+(?:\.\d+)?|an?|half an|one|two|three)(\s*1\/2|\s+and a half)?\s*(hours?|hrs?|h|minutes|mins?)\b/i);
  if (start && !end && dur) {
    const n = { a: 1, an: 1, 'half an': 0.5, one: 1, two: 2, three: 3 }[dur[1].toLowerCase()] ?? Number(dur[1]);
    const len = (n + (dur[2] ? 0.5 : 0)) * (/^h/i.test(dur[3]) ? 60 : 1);
    if (len > 0 && mins(start) + len < 1440) end = hhmm(mins(start) + Math.round(len));
  }
  return { start, end, spans: hits as Span[] };
};

// ---------------------------------------------------------------- what kind of thing it is
/** [pattern, name, icon, usually all day]. First match wins, so the specific ones come first. */
const KINDS: [RegExp, string, IconName, boolean?][] = [
  [/\binset(?: day)?\b|\b(?:staff|teacher) training day\b/i, 'INSET day', 'school', true],
  [/\bhalf[- ]term\b/i, 'Half-term', 'school', true],
  [/\b(?:first day|start) of (?:the )?(?:\w+ )?term\b|\bterm (?:starts|begins)\b/i, 'Term starts', 'school', true],
  [/\b(?:last day|end) of (?:the )?(?:\w+ )?term\b|\bterm ends\b/i, 'Last day of term', 'school', true],
  [/\bbank holiday\b/i, 'Bank holiday', 'school', true],
  [/\b(?:christmas|easter|summer|winter) holidays?\b/i, 'School holiday', 'school', true],
  [/\bworld book day\b/i, 'World Book Day', 'book', true],
  [/\b(?:non|own|no)[- ](?:school )?(?:uniform|clothes)(?: day)?\b|\bmufti(?: day)?\b|\bown clothes day\b/i, 'Non-uniform day', 'school', true],
  [/\b(?:school |class |individual )?photo(?:graph)?s?(?: day)?\b(?= day|.{0,20}\b(?:uniform|photographer))/i, 'School photos', 'school', true],
  [/\b(?:vet|vets|veterinary)\b/i, 'Vet visit', 'paw'],
  [/\b(?:(?:dog|puppy|pet|cat) groom(?:er|ers|ing)|groomers?)\b/i, 'Groomer', 'paw'],
  [/\b(?:boarding )?kennels?\b/i, 'Kennels', 'paw'],
  [/\bcattery\b/i, 'Cattery', 'paw'],
  [/\b(?:puppy|dog) (?:training|class(?:es)?|school)\b/i, 'Dog training', 'paw'],
  [/\bdog[- ]?walk(?:er|ing)?\b/i, 'Dog walk', 'paw'],
  [/\b(?:flea|worming|tick)\b(?: (?:and|&) (?:flea|worm(?:ing)?|tick))?(?: (?:treatment|tablets?|drops))?/i, 'Flea and worm treatment', 'paw', true],
  [/\bsports day\b/i, 'Sports day', 'run'],
  [/\bparents?'?s?'? (?:evening|consultations?|meetings?)\b/i, 'Parents’ evening', 'school'],
  [/\bparty\b|\bpartay\b|\bbirthday\b/i, 'Party', 'cake'],
  [/\bdisco\b/i, 'School disco', 'music'],
  [/\b(?:nativity|christmas (?:play|production|show))\b/i, 'Nativity play', 'star'],
  [/\b(?:harvest|christmas|easter|class|sharing|celebration|leavers'?|whole school)? ?assembly\b/i, 'Assembly', 'school'],
  [/\bswim(?:ming)? gala\b/i, 'Swim gala', 'swim'],
  [/\bswim(?:ming|s)?\b/i, 'Swimming', 'swim'],
  [/\brecital\b/i, 'Recital', 'music'],
  [/\bconcert\b/i, 'Concert', 'music'],
  [/\b(piano|guitar|violin|drum|singing|music|recorder|cello|flute)s?(?: lessons?| practice)?\b(?! room)/i, 'Music lesson', 'music'],
  [/\bchoir\b/i, 'Choir', 'music'], [/\borchestra\b/i, 'Orchestra', 'music'],
  [/\b(ballet|gymnastics|tap|street dance|dance|gym)\b(?! (?:hall|entrance))/i, 'Dance', 'dance'],
  [/\b(?:bake sale|cake sale|cake stall|coffee morning)\b/i, 'Bake sale', 'cake'],
  [/\b(?:summer|christmas|winter|school|spring) (?:fair|fayre|fete|fête)\b|\bfayre\b/i, 'School fair', 'star'],
  [/\b(?:trip|visit|excursion|outing)\b/i, 'Trip', 'bus'],
  [/\b(?:residential|camp|sleepover|camping)\b/i, 'Camp', 'bed'],
  [/\b(?:match|fixture|friendly|game)\b(?! (?:console|boy))/i, 'Match', 'ball'],
  [/\btournament\b/i, 'Tournament', 'ball'],
  [/\b(?:training|football|rugby|cricket|netball|hockey|tennis|basketball|soccer)\b/i, 'Training', 'ball'],
  [/\b(?:cross country|athletics|fun run|parkrun|running club)\b/i, 'Running', 'run'],
  [/\b(?:dentist|dental|orthodontist)\b/i, 'Dentist', 'tooth'],
  [/\b(?:doctor|gp|hospital|optician|eye test|nurse|clinic)(?:'s)?\b(?: appointment)?/i, 'Appointment', 'star'],
  [/\b(?:flu|nasal)[- ](?:vaccin\w+|jabs?|spray)\b|\b(?:vaccin\w+|jabs?|immunis\w+)\b/i, 'Vaccinations', 'star'],
  [/\bhair ?cut\b|\bbarbers?\b|\bhairdresser'?s?\b/i, 'Haircut', 'star'],
  [/\bplay ?date\b/i, 'Playdate', 'star'],
  [/\b(?:beavers|cubs|scouts|rainbows|brownies|guides)\b/i, 'Scouts', 'star'],
  [/\b(?:breakfast|lunch|dinner|tea|picnic|bbq|barbecue|brunch|supper)\b(?! ?(?:box|money|bag|club))(?<!packed (?:lunch|tea|dinner))/i, 'Meal', 'eat'],
  [/\b(?:\w+ )?club\b/i, 'Club', 'star'],
  [/\b(?:phonics|maths|reading|curriculum|welcome|information|open) (?:workshop|evening|morning|session|day)\b|\bworkshop\b/i, 'School session', 'book'],
  [/\b(?:show|performance|production|play)\b(?! ?(?:date|ground|time|zone|group|area))(?<=\b(?:the|school|class|our|end of year|year \d) \w+)/i, 'Show', 'star'],
  [/\bmeeting\b/i, 'Meeting', 'work'],
];
const SPORT = /\b(football|rugby|cricket|netball|hockey|tennis|basketball|swimming|athletics)\b/i;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const iconFor = (t: string): IconName => KINDS.find((k) => k[0].test(t))?.[2] || 'star';
const KEEP = /^(year|school|class|swim|piano|winter|spring|summer|autumn|christmas|easter|harvest|museum|zoo|farm|beach|theatre|library|science|art|chess|coding|lego|drama|football|rugby|cricket|netball|hockey|tennis|basketball|leavers|indoor|outdoor|cup|league|friendly|charity|sponsored|halloween|gym|end|of|national|gallery|castle|birthday|breakfast|homework|cookery|cooking|judo|karate|street|tap|ballet|book|film|movie|quiz|pta|flu)$/i;

const nameOf = (text: string, subject: string): { title: string; icon: IconName; allDay: boolean } => {
  const src = [text, subject];
  for (const t of src) {
    if (!t) continue;
    const k = KINDS.find(([re]) => re.test(t));
    if (!k) continue;
    const m = k[0].exec(t)!; let title = k[1];
    if (k[1] === 'Party') {
      const w = t.match(/\b([A-Z][a-z]+)(?:'s|s')\s+(?:(\d{1,2})(?:st|nd|rd|th)\s+)?(?:birthday\s+)?(?:[a-z]+\s+){0,2}(?:party|birthday)/) || t.match(/\bparty for ([A-Z][a-z]+)/) || t.match(/\b([A-Z][a-z]+) is (?:turning|having)/);
      title = w ? `${w[1]}’s party` : 'Party';
    } else if (k[1] === 'Match') {
      const v = t.match(/\b(?:vs?\.?|versus|against)\s+(?:the\s+)?([A-Z][\w']*(?:\s+[A-Z][\w']*){0,2})/);
      const s = t.match(SPORT);
      const team = v?.[1].replace(new RegExp(`\\s+${DAY}$`, 'i'), '');
      title = team ? `Match vs ${team}` : s ? `${cap(s[1].toLowerCase())} match` : 'Match';
    } else if (k[1] === 'Training') {
      const s = t.match(SPORT); const indoor = /\bindoors?\b/i.test(t);
      title = s ? `${cap(s[1].toLowerCase())}${/\btraining\b/i.test(t) ? ' training' : /\bclub\b/i.test(t) ? ' club' : ''}` : indoor ? 'Indoor training' : 'Training';
    } else if (k[1] === 'Music lesson') title = cap(m[1].toLowerCase()) + ' ' + (/practice/i.test(m[0]) ? 'practice' : 'lesson');
    else if (k[1] === 'Dance') title = cap(m[1].toLowerCase()) + (/\bshow\b/i.test(t) ? ' show' : '');
    else if (['Trip', 'Recital', 'Concert', 'Camp', 'Tournament', 'Club', 'School fair', 'Assembly', 'Bake sale', 'School session', 'Meal', 'Swimming', 'Scouts', 'Show', 'Appointment'].includes(k[1])) {
      const core = m[0].trim().toLowerCase();
      const lead = (t.slice(0, m.index).split(/[.,!?\n:;(]/).pop() || '').trim().split(/\s+/).filter(Boolean);
      const words: string[] = [];
      while (lead.length && words.length < 3) { const w = lead.pop()!; if (KEEP.test(w) && !/^(year|class|school)$/i.test(w)) words.unshift(w.toLowerCase()); else break; }
      while (/^(of|end)$/.test(words[0] || '')) words.shift();
      title = cap([...words, core].join(' ')).replace(/^Gp\b/, 'GP').replace(/^(Trip|Visit|Outing)$/, k[1] === 'Trip' ? 'School trip' : '$1');
      if (k[1] === 'Trip') {
        const to = t.slice(m.index).match(/^\w+ to (?:the |see (?:the )?)?([A-Z][\w']*(?:\s+(?:of\s+)?[A-Z][\w']*){0,3})/);
        if (to && dowOf(to[1]) < 0) title = 'Trip to ' + to[1];
      }
    }
    return { title, icon: k[2], allDay: !!k[3] };
  }
  const s = subject.trim();
  return { title: s && s.length <= 50 ? s : '', icon: 'star', allDay: false };
};

// ---------------------------------------------------------------- place
const VENUE = 'park|hall|school|centre|center|pool|studio|room|church|field|club|library|farm|zoo|museum|zone|arena|house|pitch|gym|theatre|cinema|ground|grounds|surgery|clinic|dental|playground|cafe|café|pub|stadium|court|courts|academy|lanes|bowling|leisure|pavilion|castle|gardens|classroom|astro|village|scout hut|hut|barn|soft play|entrance|gate|office|community';
const VENUE_ANY = VENUE.replace(/\b([a-z])/g, (c) => `[${c}${c.toUpperCase()}]`).replace(/\|\[cC\]lub\|/, '|');
const STOP = /^(?:please|bring|on|from|for|with|this|next|and|to|if|so|but|where|when|then|as|until|by|meet|we|you|they|there|all|can|is|are|starting|starts|finishing|instead|due|because|kids|children|parents)$/i;
const NOPLACE = /^(?:the )?(?:end|start|beginning|moment|latest|least|time|weekend|same|home time|\d|school gates? time|once|first|lunch|break|noon|night|all|any|this|that|your|their|our|half|\W)/i;
export const findPlace = (text: string, spans: Span[]): string => {
  // Dates and times become a mark, so a place can't run through them.
  let t = text; for (const s of [...spans].sort((a, b) => b.i - a.i)) t = t.slice(0, s.i) + '|'.repeat(s.j - s.i) + t.slice(s.j);
  const lab = t.match(/(?:^|\n|\. )\s*(?:venue|location|where|place|address)\s*[:-]\s*([^\n|]{3,80})/i);
  if (lab) return clean(lab[1].replace(/[.;]\s.*$/, ''));
  const take = (from: number) => {
    const words: string[] = []; let rest = t.slice(from);
    for (let m; (m = rest.match(/^\s*([\w'’&.]+|,|-)/)); rest = rest.slice(m[0].length)) {
      const w = m[1];
      if (w === ',' || w === '-') {
        const next = rest.slice(m[0].length).match(/^\s*(?:the\s+)?([A-Z][\w']*|\d+[A-Za-z]?)(?:\s+([\w']+))?/);
        if (!words.length || !next || STOP.test(next[1]) || dowOf(next[1]) >= 0 && next[1].length > 2 && new RegExp(`^${DAY}$`, 'i').test(next[1])) break;
        words.push(','); continue;
      }
      if (STOP.test(w) && words.length) break;
      words.push(w.replace(/\.$/, '')); if (/\.$/.test(w) || words.length > 9) break;
    }
    return clean(words.join(' '));
  };
  const cands: { p: string; s: number }[] = [];
  const venue = new RegExp(`\\b(?:${VENUE})\\b`, 'i');
  for (const m of t.matchAll(/(?:\b(at|in|to|@)|@)\s*(?:the\s+)?(?=[\w'])/gi)) {
    const p = take(m.index! + m[0].length);
    if (!p || p.length < 3 || NOPLACE.test(p)) continue;
    const proper = /^[A-Z]/.test(p), v = venue.test(p), at = /^(at|@)/i.test(m[0]);
    if (!(v || (proper && at)) || /^(January|February|March|April|May|June|July|August|September|October|November|December|Year|Reception|Class|PE|Mr|Mrs|Miss|Ms)\b/.test(p)) continue;
    cands.push({ p, s: (at ? 3 : /^in/i.test(m[0]) ? 2 : 0) + (v ? 2 : 0) + (proper ? 2 : 0) });
  }
  for (const m of t.matchAll(new RegExp(`(?:^|[,.|\\n]\\s*)((?:[A-Z][\\w']*\\s+){0,3}(?:${VENUE_ANY})\\b(?:,?\\s+(?:[A-Z]\\w*|\\d+)){0,2})`, 'g'))) {
    if (/^[A-Z]/.test(m[1]) && !STOP.test(m[1].split(' ')[0])) cands.push({ p: clean(m[1]), s: 4 });
  }
  for (const m of t.matchAll(new RegExp(`[,|\\n]\\s*((?:[\\w']+\\s+){0,2}(?:${VENUE_ANY}))\\s*(?=[,.|\\n]|$)`, 'g'))) if (!STOP.test(m[1].split(' ')[0])) cands.push({ p: clean(m[1]), s: 3 });
  return cands.sort((a, b) => b.s - a.s || b.p.length - a.p.length)[0]?.p || '';
};
const clean = (s: string) => cap(s.replace(/\s+,/g, ',').replace(/\|+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,.-]+|[\s,.;:!-]+$/g, ''));

// ---------------------------------------------------------------- what to bring
const ITEM = /\b(kit|boots|pads|water|bottle|lunch|snack|coat|wellies|wellingtons|hat|gloves|towel|goggles|cap|costume|trunks|shoes|trainers|socks|bag|rucksack|cash|money|form|slip|cake|cakes|cream|suncream|sunscreen|jumper|t-shirt|shirt|pyjamas|sleeping|torch|racket|instrument|book|reading|pe|uniform|tights|leotard|waterproofs?|lunchbox|teddy|present|card|donation|inhaler|glasses|drink|gum ?shield|mouthguard|stick|bat|helmet|apron)s?\b/i;
export const findNeeds = (text: string): string[] => {
  const out: string[] = [];
  const add = (raw: string) => {
    let s = raw.replace(/\(.*?\)/g, ' ').replace(/^[\s,;:.-]+|[\s,;:.!-]+$/g, '').replace(/^(?:and|also|plus|with|please|to|their|your|a|an|the|some|own|any|his|her|in|on|is|it|bring|wear|have|need|pack|named?|labelled|clearly|full|spare)\s+/i, '');
    for (let k = 0; k < 4; k++) s = s.replace(/^(?:and|also|plus|with|please|to|their|your|a|an|the|some|own|his|her|bring|wear|have|pack|clearly|labelled|named)\s+/i, '');
    s = s.replace(/\s+(?:please|pls|plz|thanks|thank you|too|as well|if (?:you|they|possible).*|for the (?:day|trip|children).*|on the day|with (?:them|you)|and be .*|in (?:a|case) .*|so .*|which .*|that .*|because .*|as (?:it|we|they).*)$/i, '').trim();
    if (s.length < 2 || s.length > 38 || s.split(' ').length > 6 || /\b(?:will|can|is|are|be|we|you|they|know|sure|collect|arrive|reply|remember|welcome|email|contact)\b/i.test(s)) return;
    s = cap(s); if (!out.some((x) => x.toLowerCase().includes(s.toLowerCase()) || s.toLowerCase().includes(x.toLowerCase()))) out.push(s);
  };
  const list = (s: string) => s.replace(/\b(shin|gum|mouth) and\b/gi, '$1 and').split(/,|;|\s&\s|\s\+\s|\band\b|\bplus\b|\n|•/i).forEach(add);
  for (const s of text.split(/(?<=[.!?])\s+|\n+/)) {
    const m = s.match(/\b(?:please\s+)?(?:bring(?:ing)?|provide|(?:will|you'll|they'll)?\s?need(?:s)?(?: to (?:bring|wear|have))?|wear(?:ing)?|pack|don't forget|remember(?: to bring)?|come (?:in|with|dressed in)|must have|send (?:in|them in with)|with)(?!\s+(?:to know|to|your child|you|the class|all|us|me|help|volunteers|a parent|parents)\b)\s+(.+)$/i);
    const strong = m && !/^\s*with\b/i.test(m[0]);
    if (m && (strong || ITEM.test(m[1])) && !/^(?:we|if|can|could|do|let) .*\bneed\b.*\b(?:volunteers|helpers|drivers|to know)\b/i.test(s)) {
      // "bring blue kit and £3 referee cash". Stop where a new thought starts.
      const body = m[1].split(/\b(?:and|as) (?:we|they|the coach|arrive|meet|be)\b|\s-\s|\bto the\b|\bfor (?:the|a|an) (?!day)|\bat \d|\bby \d|\(/i)[0];
      if (strong || ITEM.test(body)) list(body);
    } else {
      // "Shin pads and water please!", "Trainers not boots please", "Packed lunch and £5 please"
      const p = s.match(/^(.{3,60}?)[,\s]*(?:please|pls)\b[\s!.]*$/i);
      if (p && ITEM.test(p[1]) && !/\b(?:let|reply|can|could|return|send|ensure|make)\b/i.test(p[1])) {
        if (/\bnot\b/i.test(p[1])) add(p[1].replace(/\s+not\s+/i, ', not ')); else list(p[1]);
      } else if (/\bpacked lunch(?:es)?\b/i.test(s) && !/\b(?:provided|no packed|won't need)\b/i.test(s)) add('Packed lunch');
      const own = s.match(/^\s*(?:kit|equipment|what to bring|to bring|wear|clothing)\s*[:-]\s*(.+)$/i); if (own) list(own[1]);
    }
  }
  for (const m of text.matchAll(/£\s?(\d+(?:\.\d{2})?)(?:\s+(?:in\s+)?(cash|referee cash|ref(?:eree)? (?:fee|money)|donation|contribution|deposit|spending money|entry|per child|each))?/gi)) {
    if (out.some((x) => x.includes('£' + m[1]))) continue;
    const near2 = text.slice(Math.max(0, m.index! - 40), m.index! + m[0].length + 20);
    if (/\b(?:raised|worth|prize|win|value|save|parentpay|online)\b/i.test(near2) && !/\bbring|cash|please/i.test(near2)) continue;
    out.push(`£${m[1]}${m[2] ? ' ' + m[2].toLowerCase().replace('per child', '').replace('each', '') : ''}`.trim());
  }
  return out.slice(0, 8);
};

// ---------------------------------------------------------------- who it's for
const PETS = /\b(?:vets?|veterinary|groom(?:er|ers|ing)|kennels?|cattery|flea|worming|pupp(?:y|ies)|kittens?|dogs?|cats?|pets?)\b/i;
const BOTH = /\bboth (?:of )?(?:the |my |our |your )?(?:kids|children|boys|girls)\b/i;
export const findKid = (text: string, ctx: Ctx): { kid: Who; also?: string[]; sure: boolean; pet?: boolean } => {
  const kids = ctx.people.filter((p) => p.kind === 'child');
  const named = ctx.people.filter((p) => p.name && new RegExp(`\\b${p.name.replace(/[^\w ]/g, '')}\\b`, 'i').test(text) && !new RegExp(`\\b${p.name}(?:'s)? (?:\\d+\\w+ )?(?:birthday|party)`, 'i').test(text));
  const c = named.filter((p) => p.kind !== 'adult');
  if (c.length === 1) return { kid: c[0].id, sure: true };
  if (c.length > 1) return { ...setFor(c.map((p) => p.id)), sure: true };
  if (kids.length === 2 && BOTH.test(text)) return { ...setFor(kids.map((p) => p.id)), sure: true };
  // "Party on Saturday, Mark and Sarah": two grown-ups by name. One alone is more often the sender.
  if (named.length > 1) return { ...setFor(named.map((p) => p.id)), sure: true };
  // "The vet visits Year 2" is about school, not the family's own dog.
  const pets = ctx.people.filter((p) => p.kind === 'pet');
  if (pets.length && PETS.test(text) && !/\b(?:school|pupils?|assembly|year \d|reception|trip)\b/i.test(text)) {
    const dog = /\b(?:dogs?|pupp(?:y|ies)|kennels?)\b/i.test(text), cat = /\b(?:cats?|kittens?|cattery)\b/i.test(text);
    const fit = dog === cat ? pets : pets.filter((p) => p.pet === (dog ? 'dog' : 'cat'));
    if (fit.length === 1) return { kid: fit[0].id, sure: true };
    if (fit.length) return { kid: 'all', sure: false, pet: true };
  }
  const hint = ctx.src && ctx.hints?.[ctx.src.toLowerCase()];
  if (hint) return { kid: hint, sure: true };
  if (kids.length === 1) return { kid: kids[0].id, sure: true };
  return { kid: 'all', sure: false };
};

// ---------------------------------------------------------------- putting it together
export const blank = (date = ''): Draft => ({ title: '', date, start: '', end: '', allDay: false, place: '', kid: 'all', who: '', icon: 'star', needs: [], repeat: 'none', cancelled: false, notes: [] });

const repeatOf = (t: string): Draft['repeat'] =>
  /\b(?:every|each)\s+(?:other|second)\s+week|\bfortnightly\b|\bevery two weeks\b/i.test(t) ? 'fortnight'
    : /\b(?:weekly|every week|each week)\b|\b(?:every|each)\s+(?:mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(?:mon|tues|wednes|thurs|fri|satur|sun)days\b/i.test(t)
      ? /\bterm[- ]?time\b|\bduring term\b|\bthis term\b/i.test(t) ? 'term' : 'weekly' : 'none';

const one = (text: string, ctx: Ctx, ref: string, subject: string, whole: string, sent = ''): Draft | null => {
  let dates = findDates(text, ref);
  const spans: Span[] = [...dates];
  const reply = dates.filter((d) => d.replyBy);
  const live = dates.filter((d) => !d.replyBy && !d.old);
  dates = live.length ? live : dates.filter((d) => !d.old);
  const main = /\b(?:moved|changed|rescheduled|postponed|now)\b/i.test(text) && live.length > 1 ? live[live.length - 1] : dates.find((d) => /\d/.test(text.slice(d.i, d.j))) || dates[0];
  const times = pickTimes(text, spans);
  const kind = nameOf(text, subject), rep = repeatOf(text);
  let date = main?.date || '';
  if (!date && rep !== 'none') { const m = text.match(/\b(mon|tues|wednes|thurs|fri|satur|sun)days?\b/i); if (m) date = nextDow(dowOf(m[1]), ref, 0); }
  // "Dinner at 6pm" with no day most likely means the day it was sent.
  const guess = !date && !!times.start && !!sent, bad = badDate(text);
  if (guess && !bad) date = sent;
  if (!date && !times.start) return null;
  const kid = findKid(text + '\n' + subject, ctx);
  const d: Draft = {
    ...blank(date), title: kind.title, icon: kind.icon, endDate: main?.endDate, start: times.start, end: times.end,
    allDay: !times.start && (kind.allDay || !!main?.endDate),
    place: findPlace(text, [...spans, ...times.spans]), needs: findNeeds(text).map((t) => ({ t, on: false })),
    kid: kid.kid, also: kid.also, who: '', repeat: rep,
    cancelled: /\b(?:cancelled|canceled|called off|not going ahead|won't be (?:any )?\w+ (?:on|this)|no (?:training|swimming|club|practice|session|match|lesson)s? (?:this|on|tomorrow|today|next))\b/i.test(whole === text ? text : text + ' '),
    notes: [],
  };
  if (kind.allDay && d.start && /\b(?:inset|half[- ]term|holiday|uniform)\b/i.test(d.title)) { d.start = d.end = ''; d.allDay = true; }
  if (main?.note) d.notes.push(main.note);
  if (bad) d.notes.push(`The message says ${bad.words}, which isn’t a real date. Check the date.`);
  else if (guess) d.notes.push('Check the date. The message didn’t say which day.');
  if (main?.replyBy && live.length === 0) { d.title = d.title ? 'Reply about ' + d.title.charAt(0).toLowerCase() + d.title.slice(1) : 'Reply needed'; d.allDay = !d.start; }
  else for (const r of reply) { const label = /\bpay/i.test(text.slice(Math.max(0, r.i - 60), r.i)) ? 'Pay' : /\b(?:form|slip|consent)/i.test(text.slice(Math.max(0, r.i - 60), r.i)) ? 'Return the form' : 'Reply'; d.needs.push({ t: `${label} by ${DOW[dow(r.date)].slice(0, 3)} ${Number(r.date.slice(8))} ${MON[Number(r.date.slice(5, 7)) - 1].slice(0, 3)}`, on: false }); }
  if (!kid.sure && (kid.pet || ctx.people.filter((p) => p.kind === 'child').length > 1)) d.notes.push('Who is this for?');
  if (date && date < ctx.today && !(d.endDate && d.endDate >= ctx.today) && rep === 'none') d.notes.push('This date has already passed.');
  return d;
};

/** Reads one message, email or the text from a photo. Newsletters can hold several events. */
export const parse = (raw: string, ctx: Ctx): Draft[] => {
  const { text, ref, subject } = unwrap(raw, ctx.today);
  if (!text && !subject) return [];
  return chatParts(text, ref).flatMap((p) => read(p, subject, ctx));
};
const read = ({ text, ref, sent, chat }: ChatPart, subject: string, ctx: Ctx): Draft[] => {
  const all = findDates(text, ref).filter((d) => !d.replyBy && !d.old);
  const moved = /\b(?:moved|rescheduled|postponed|changed)\b/i.test(text);
  const distinct = new Set(all.map((d) => d.date));
  if (distinct.size > 1 && !moved) {
    // One event per line or sentence that has its own date; undated text after it belongs to it.
    const lines = text.split('\n').map((s) => s.trim()).filter(Boolean);
    const dated = (s: string) => findDates(s, ref).some((d) => !d.replyBy && !d.old);
    let parts = lines.filter(dated).length > 1 ? lines : text.split(/(?<=[.!?])\s+(?=[A-Z£])|\n+/);
    const groups: string[] = []; let head = '';
    for (const [k, p] of parts.entries()) {
      if (dated(p)) {
        // A short heading above a date names that date.
        const prev = parts[k - 1];
        const h = prev && !dated(prev) && prev.length < 48 && !/[.!?]$/.test(prev) && k > 0 ? prev + '\n' : '';
        if (h && groups.length) groups[groups.length - 1] = groups[groups.length - 1].replace('\n' + prev, '');
        groups.push(h + p);
      } else if (groups.length) groups[groups.length - 1] += '\n' + p; else head += p + '\n';
    }
    const heads = nameOf(head, subject);
    const drafts = groups.map((g) => one(g, ctx, ref, '', text)).filter((d): d is Draft => !!d && !!d.date).map((d) => {
      if (!d.title) { d.title = heads.title || lead(groups[0]); d.icon = d.icon === 'star' ? heads.icon : d.icon; }
      return d;
    });
    const seen = new Set<string>();
    const uniq = drafts.filter((d) => { const k = d.date + d.title + d.start; if (seen.has(k)) return false; seen.add(k); return true; });
    // The same event mentioned with two dates, such as a trip and its reply date, stays as one.
    if (uniq.length > 1) return uniq;
  }
  const d = one(text, ctx, ref, subject, text, sent);
  if (!d) return [];
  if (!d.title) d.title = (chat && lead(saying(text, ref))) || lead(text);
  return [d];
};
/** In a chat, the line that holds the date or time says more than the group's name above it. */
const saying = (text: string, ref: string) => {
  // A long line with no full stop runs on to the next one, because the bubble ran out of room.
  const joined = text.replace(/([^\n]{24,}[^\n.!?]|\b(?:and|to|at|the|a|with|for|on|of|&))\n(?=\S)|(?<![.!?])\n(?=[a-z])/g, '$1 ');
  return joined.split(/\n|(?<=[.!?])\s+/).find((l) => findDates(l, ref).length || findTimes(l).length) || joined;
};
/** With nothing better to go on, the first few words before the date make a name. */
const lead = (text: string) => {
  const first = (text.split(/[\n.!?]/)[0] || '').replace(/^(?:hi|hello|dear|hey|morning|reminder|just a reminder(?: that)?|please note(?: that)?)\b[^,:]*[,:]?\s*/i, '');
  const cuts = [findDates(first, '2027-01-01')[0]?.i, badDate(first)?.i, findTimes(first)[0]?.i].filter((x) => x !== undefined), s = clean((cuts.length ? first.slice(0, Math.min(...cuts)) : first).replace(/\b(?:is|on|will be|this|the|at)\s*$/i, ''));
  return s.length >= 3 && /\p{L}{2}/u.test(s) && s.length <= 40 && s.split(' ').length <= 6 ? s : '';
};

// ---------------------------------------------------------------- "It's 5:30 not 5"
export const applyNote = (d: Draft, note: string, ctx: Ctx): { draft: Draft; said: string } => {
  const n = tidy(note).trim(), out = { ...d }, said: string[] = [];
  if (!n) return { draft: d, said: 'Say what’s wrong, such as “It’s 5:30 not 5”.' };
  // What follows "not" is the wrong value.
  const right = n.replace(/,?\s*\bnot\b.*$/i, '');
  const days = findDates(right, ctx.today);
  if (days[0]) { const len = d.endDate && d.date ? diff(d.date, d.endDate) : 0; out.date = days[0].date; out.endDate = days[0].endDate || (len ? plus(out.date, len) : undefined); said.push('date'); }
  let t = findTimes(right, days);
  if (t[0]?.role !== 'range') t = findTimes(/\d/.test(right) && !days.length ? right.replace(/\b(it'?s|its|is|be|starts?|to|now)\s+(\d{1,2}(?:[:.]\d{2})?)\b(?!\s*(?:am|pm|:))/i, '$1 at $2') : right, days);
  if (t[0]) {
    const h = t[0], fix = (x: string) => (!/[ap]\.?m/i.test(right) && d.start && mins(d.start) >= 720 && mins(x) < 720 ? hhmm(mins(x) + 720) : x);
    const len = d.end && d.start ? mins(d.end) - mins(d.start) : 0;
    if (h.role === 'range') { out.start = h.start; out.end = h.end; said.push('times'); }
    else if (h.role === 'end' || /\b(?:end|finish|until|till)/i.test(right)) { out.end = fix(h.start); said.push('end time'); }
    else { out.start = fix(h.start); if (len > 0) out.end = hhmm(Math.min(1439, mins(out.start) + len)); said.push('start time'); }
    out.allDay = false;
  }
  if (/\ball day\b/i.test(right)) { out.allDay = true; out.start = out.end = ''; said.push('time'); }
  const who = ctx.people.filter((x) => new RegExp(`\\b(?:${[x.name, x.label].filter(Boolean).join('|')})\\b`, 'i').test(right)), p = who[0], kids = ctx.people.filter((x) => x.kind === 'child');
  if (p) { if (who.length === 1 && p.kind === 'adult' && !/\bfor\b/i.test(right)) { out.who = p.id; said.push('who’s taking it'); } else { Object.assign(out, setFor(who.map((x) => x.id))); said.push('who it’s for'); } }
  else if (kids.length > 1 && BOTH.test(right)) { Object.assign(out, setFor(kids.map((x) => x.id))); said.push('who it’s for'); }
  else if (/\b(?:everyone|all of us|whole family)\b/i.test(right)) { Object.assign(out, setFor(['all'])); said.push('who it’s for'); }
  const place = findPlace(right, [...days, ...t]); if (place) { out.place = place; said.push('place'); }
  const call = right.match(/\b(?:call it|it'?s called|name(?: it)?(?: is)?|rename (?:it )?to)\s+(.+)$/i); if (call) { out.title = clean(call[1]); out.icon = iconFor(out.title); said.push('name'); }
  const needs = /\b(?:bring|needs?|pack)\b/i.test(right) ? findNeeds(right).filter((x) => !d.needs.some((y) => y.t.toLowerCase() === x.toLowerCase())) : [];
  if (needs.length) { out.needs = [...d.needs, ...needs.map((x) => ({ t: x, on: false }))]; said.push('things to bring'); }
  if (!said.length) return { draft: d, said: 'I couldn’t work that one out. You can change the details below.' };
  if (days[0]) out.notes = d.notes.filter((x) => !/Check the date|already passed/.test(x));
  if (p || said.includes('who it’s for')) out.notes = out.notes.filter((x) => x !== 'Who is this for?');
  return { draft: out, said: 'Changed the ' + said.join(' and ') + '.' };
};
