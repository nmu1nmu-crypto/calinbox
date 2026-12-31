/**
 * Takes the app's own furniture off a chat screenshot: the time each message was sent, the "Today" label, ticks and buttons.
 * Without this, the time a message was sent can be mistaken for the time of the event.
 */
import { DOW, MON, dow, plus, valid, ymd } from './dates';

/** `sent` is the day shown above the messages, when there is one. `chat` is true when this is clearly a chat. */
export interface ChatPart { text: string; ref: string; sent: string; chat: boolean }

const CLOCK = '(\\d{1,2})[:.](\\d{2})(?:\\s?[ap]\\.?m\\.?)?';
// Read by a camera, two ticks can come out as almost anything.
const BARE = new RegExp(`^\\W*(?:edited\\W*)?${CLOCK}\\s*(?:edited)?[\\s✓✔√☑vVwW/\\\\~.,;:•·]{0,6}$`, 'i');
const TICKED = new RegExp(`\\s*\\b(?:edited\\s*)?${CLOCK}\\s*(?:[✓✔√☑]+|\\/\\/|vv|√/)[\\s✓✔√☑/]*$`, 'i');
const ENDS = new RegExp(`^(.*\\S)\\s+(?:edited\\s*)?(\\d{1,2}):(\\d{2})(?:\\s?[ap]\\.?m\\.?)?$`, 'i');
const CUE = /(?:\b(?:at|from|to|by|until|till?|before|after|around|about|and|for|times?|starts?|starting|begins?|finish(?:es)?|ends?|off|open|back|arrives?|arriving|meet(?:ing)?|leav(?:es?|ing)|departs?|ko|trains?|bus|coach|flight|lands?|doors)|[-@:,(])\s*$/i;
const APP = /^\W*(?:i?message|text message(?: . (?:sms|rcs))?|type a message|online|typing\W*|last seen .{3,30}|forwarded(?: many times)?|edited|delivered|(?:read|seen|delivered) (?:today |yesterday )?\d{1,2}[:.]\d{2}.{0,4}|(?:tap|click) here for (?:contact|group) info|messages and calls are end-to-end encrypted.*|unread messages?|\d+ unread messages?|whatsapp|you deleted this message|this message was deleted)\W*$/i;
/** Icons read as letters and signs: "000", "+", "O O". */
const ICONS = /^[^\p{L}\p{N}£]*$|^[\s\W0oO]{2,8}$/u;
const ANYTIME = /\b\d{1,2}[:.]\d{2}\b|\b\d{1,2}\s?[ap]\.?m\b|\bnoon\b|\bmidday\b|\bmidnight\b|\bo'clock\b/i;
const MONTHS = MON.map((m) => `${m.slice(0, 3)}(?:${m.slice(3)})?`).join('|').replace('Sep(', 'Sept?(').replace('Sept?(?:tember)', 'Sep(?:t(?:ember)?)');
const DAYS = DOW.map((d) => `${d.slice(0, 3)}(?:${d.slice(3)})?`).join('|');
const AT = `(?:,?\\s*(?:at\\s+)?(${CLOCK}))?`;
const NEAR = new RegExp(`^\\W*(today|yesterday)${AT}\\W*$`, 'i');
const WEEKDAY = new RegExp(`^\\W*(${DAYS})${AT}\\W*$`, 'i');
const DATED = new RegExp(`^\\W*(?:(?:${DAYS}),?\\s+)?(\\d{1,2})\\s+(${MONTHS}),?(?:\\s+(20\\d{2}))?${AT}\\W*$`, 'i');

/** The day a label such as "Yesterday" or "29 December 2026" stands for. Labels never point to the future. */
const labelDay = (line: string, today: string, chat: boolean): string => {
  const n = line.match(NEAR); if (n) return plus(today, /^y/i.test(n[1]) ? -1 : 0);
  if (!chat) return '';
  const w = line.match(WEEKDAY);
  if (w) { const k = DOW.findIndex((d) => d.slice(0, 3).toLowerCase() === w[1].slice(0, 3).toLowerCase()); return plus(today, -((dow(today) - k + 6) % 7 + 1)); }
  const d = line.match(DATED); if (!d) return '';
  const m = MON.findIndex((x) => x.slice(0, 3).toLowerCase() === d[2].slice(0, 3).toLowerCase()) + 1, y = Number(d[3] || today.slice(0, 4));
  for (const k of d[3] ? [y] : [y, y - 1]) if (valid(k, m, +d[1])) { const x = ymd(k, m, +d[1]); if (x <= today && (d[3] || x > plus(today, -60))) return x; }
  return '';
};

export const chatParts = (text: string, ref: string): ChatPart[] => {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  // Events start on the hour or at five past, ten past and so on. Messages are sent at any minute.
  const odd = (l: string) => { const m = l.match(BARE); return !!m && +m[1] < 24 && +m[2] < 60 && +m[2] % 5 > 0; };
  const chat = lines.some((l) => NEAR.test(l) || APP.test(l) || TICKED.test(l) || odd(l));
  const parts: ChatPart[] = [{ text: '', ref, sent: '', chat }];
  const kept: { l: string; p: number }[] = [];
  lines.forEach((line, k) => {
    const day = labelDay(line, ref, chat);
    if (day) { parts.push({ text: '', ref: day, sent: day, chat }); return; }
    if (APP.test(line) && !/^\W*online\W*$/i.test(line) || (chat && (/^\W*online\W*$/i.test(line) || ICONS.test(line)))) return;
    if (BARE.test(line)) {
      const edge = k === 0 || k === lines.length - 1;
      if (odd(line) || chat || (edge && lines.some((l, i) => i !== k && ANYTIME.test(l)))) return;
    }
    let l = line.replace(TICKED, '');
    const e = l === line && l.match(ENDS);
    if (e && !CUE.test(e[1]) && +e[2] < 24 && (+e[3] % 5 > 0 || (chat && k === lines.length - 1 && [...lines.slice(0, k), e[1]].some((x) => ANYTIME.test(x) && !BARE.test(x))))) l = e[1];
    if (l) kept.push({ l, p: parts.length - 1 });
  });
  for (const x of kept) parts[x.p].text += (parts[x.p].text ? '\n' : '') + x.l;
  // A chat's name, above the first label, belongs with the messages under it.
  const full = parts.filter((p) => p.text);
  if (full.length > 1 && !full[0].sent && !/\d/.test(full[0].text)) full.shift();
  return full.length ? full : [parts[0]];
};
/** The words of the messages alone, for the phone's AI. */
export const chatText = (text: string, ref: string) => chatParts(text, ref).map((p) => (p.sent && p.sent !== ref ? `(Sent on ${DOW[dow(p.sent)]} ${p.sent})\n` : '') + p.text).join('\n\n').trim();
