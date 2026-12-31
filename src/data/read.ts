import { DOW, dow } from '../core/dates';
import { chatText } from '../core/chat';
import { blank, unwrap, type Ctx } from '../core/parse';
import { merge, promptFor, readJson, type AiEvent } from '../core/merge';
import type { Draft, InboxItem } from '../core/types';
import { aiStatus, ask, pdfText, recognizeText } from '../platform/reader';
import { keep } from '../platform/files';
import { addItems, get, getLive, people, say, set, setLive, stamp, uid } from './store';

export interface Shared { text?: string; image?: string; pdf?: string; src: string; from?: string }

/** Long newsletters are read in sections, because the phone's model has a small memory. */
export const sections = (t: string, max = 5000) => {
  const out: string[] = []; let cur = '';
  for (const p of t.split(/\n{2,}|\n(?=\s*(?:[-•*]|\d{1,2}[ /]))/)) { if (cur && cur.length + p.length > max) { out.push(cur); cur = ''; } cur += (cur ? '\n' : '') + p.slice(0, max); }
  return cur ? [...out, cur].slice(0, 6) : out;
};

/** Reads something a parent shared and puts what it finds in the inbox. Returns how many events it found. */
export const readShared = async (x: Shared): Promise<number> => {
  const s = get(), today = getLive().today;
  const src = x.src + (x.from?.trim() ? ', ' + x.from.trim() : '');
  const ctx: Ctx = { today, people: people(s), me: s.me, hints: s.hints, src: x.from?.trim() };
  const image = x.image ? await keep(x.image).catch(() => undefined) : undefined;
  // The free plan counts what is read, not what is found.
  const month = today.slice(0, 7); set((y) => ({ reads: { month, n: (y.reads.month === month ? y.reads.n : 0) + 1 } }));
  setLive({ reading: true });
  let text = x.text?.trim() || '', drafts: Draft[] = [], usedAi = false;
  try {
    if (image) text = [text, await recognizeText(image).catch(() => '')].filter(Boolean).join('\n');
    if (x.pdf) text = [text, await pdfText(x.pdf).catch(() => '')].filter(Boolean).join('\n');
    const found: AiEvent[] = [];
    if (s.settings.ai && text && (await aiStatus()) === 'ready') {
      const u = unwrap(text, today), words = [u.subject && 'Subject: ' + u.subject, chatText(u.text, u.ref)].filter(Boolean).join('\n\n');
      for (const part of sections(words)) {
        try { found.push(...readJson(await ask(promptFor(part, today, DOW[dow(today)]), image || null))); usedAi = true; } catch { /* that section is still read below */ }
      }
    }
    drafts = merge(found, text, ctx);
  } finally { setLive({ reading: false }); }
  const at = stamp(), me = s.t.people[s.me];
  const item = (d: Draft): InboxItem => ({ ...d, who: d.who || (me?.kind === 'adult' ? me.id : ''), id: uid(), src, text: text.slice(0, 4000), image, at, reader: usedAi ? 'ai' : 'basic' });
  if (drafts.length) { addItems(drafts.map(item)); return drafts.length; }
  // Nothing readable: say so and open a blank event. Never send it anywhere else to be read.
  addItems([item({ ...blank(''), notes: [text ? 'We couldn’t find a date in this. Please add the details.' : 'This phone couldn’t read that. Please add the details.'] })]);
  return 0;
};
export const announce = (n: number) => say(n === 0 ? 'No date found. Add the details yourself.' : n === 1 ? 'Found 1 event to check' : `Found ${n} events to check`);

export const typed = (): string => {
  const s = get(), id = uid(), me = s.t.people[s.me], child = people(s).filter((p) => p.kind === 'child');
  addItems([{ ...blank(getLive().today), kid: child.length === 1 ? child[0].id : 'all', who: me?.kind === 'adult' ? me.id : '', id, src: 'Typed in', text: '', at: stamp(), reader: 'typed' }]);
  return id;
};
