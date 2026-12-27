/**
 * Two-way sync between the family's plan and one calendar on this phone (Apple, Google or Outlook,
 * whichever accounts the phone already has). This file only decides what to do; it touches nothing.
 */
import type { Occ } from './types';
import { diff } from './dates';

/** The parts that exist in both places. */
export interface Fields { title: string; date: string; endDate?: string; start: string; end: string; place: string }
/** `id` names one appearance: repeating events in the phone's calendar have one per date. */
export interface Native extends Fields { id: string; tag?: string }
/** What both sides looked like when they last matched. */
export interface Link { key: string; nativeId: string; base: Fields }

export interface SyncPlan {
  createNative: { key: string; f: Fields }[];
  updateNative: { key: string; nativeId: string; f: Fields }[];
  deleteNative: { key: string; nativeId: string }[];
  createApp: { nativeId: string; f: Fields }[];
  updateApp: { key: string; f: Partial<Fields> }[];
  deleteApp: { key: string }[];
  /** Links to keep. The caller adds the ones for things it creates. */
  links: Link[];
  /** Same detail changed in both places; the family's plan won. */
  conflicts: { key: string; field: keyof Fields }[];
  /** Everything vanished at once, which means a removed account rather than 40 deliberate deletions. */
  halted: boolean;
}

const KEYS: (keyof Fields)[] = ['title', 'date', 'endDate', 'start', 'end', 'place'];
export const fieldsOf = (o: Fields): Fields => ({ title: o.title, date: o.date, endDate: o.endDate && o.endDate > o.date ? o.endDate : undefined, start: o.start, end: o.end, place: o.place || '' });
const eq = (a: Fields, b: Fields) => KEYS.every((k) => (a[k] || '') === (b[k] || ''));
const near = (a: Fields, b: Fields) => a.date === b.date && a.start === b.start && a.title.trim().toLowerCase() === b.title.trim().toLowerCase();

export const plan = (occ: Occ[], native: Native[], links: Link[], from: string, to: string): SyncPlan => {
  const out: SyncPlan = { createNative: [], updateNative: [], deleteNative: [], createApp: [], updateApp: [], deleteApp: [], links: [], conflicts: [], halted: false };
  const app = new Map(occ.map((o) => [o.key, o])), nat = new Map(native.map((n) => [n.id, n]));
  const byTag = new Map(native.filter((n) => n.tag).map((n) => [n.tag!, n]));
  const inside = (f: Fields) => diff(from, f.date) >= 0 && diff(f.date, to) >= 0;
  const live = links.filter((l) => inside(l.base));
  if (live.length > 3 && live.every((l) => !nat.has(l.nativeId) && !byTag.has(l.key))) return { ...out, links, halted: true };

  const usedN = new Set<string>(), usedA = new Set<string>();
  for (const l of links) {
    const a = app.get(l.key), n = nat.get(l.nativeId) || byTag.get(l.key);
    if (n) usedN.add(n.id);
    if (a) usedA.add(a.key);
    if (!a && !n) { if (!inside(l.base)) out.links.push(l); continue; }
    if (a && !n) {
      // Not in the list we read can also mean "outside the dates we read".
      if (!inside(l.base)) { out.links.push(l); continue; }
      const af = fieldsOf(a);
      // Deleted there but edited here: keep the edit.
      if (eq(af, l.base)) out.deleteApp.push({ key: a.key }); else out.createNative.push({ key: a.key, f: af });
      continue;
    }
    if (!a && n) {
      if (!inside(l.base)) { out.links.push(l); continue; }
      out.deleteNative.push({ key: l.key, nativeId: n.id });
      continue;
    }
    const af = fieldsOf(a!), nf = fieldsOf(n!), merged = { ...af }, toApp: Partial<Fields> = {};
    for (const k of KEYS) {
      const [x, y, b] = [af[k] || '', nf[k] || '', l.base[k] || ''];
      if (x === y) continue;
      if (x === b) { (merged as any)[k] = nf[k]; (toApp as any)[k] = nf[k]; }
      else if (y !== b) out.conflicts.push({ key: l.key, field: k });
    }
    if (Object.keys(toApp).length) out.updateApp.push({ key: a!.key, f: toApp });
    if (!eq(merged, nf)) out.updateNative.push({ key: a!.key, nativeId: n!.id, f: merged });
    out.links.push({ key: l.key, nativeId: n!.id, base: merged });
  }
  for (const a of occ) {
    if (usedA.has(a.key)) continue;
    const f = fieldsOf(a);
    // The other parent's phone may have put it in the shared calendar already.
    const n = [byTag.get(a.key)].find((x) => x && !usedN.has(x.id)) || native.find((x) => !usedN.has(x.id) && !x.tag && near(x, f));
    if (n) { usedN.add(n.id); out.links.push({ key: a.key, nativeId: n.id, base: f }); if (!eq(fieldsOf(n), f)) out.updateNative.push({ key: a.key, nativeId: n.id, f }); }
    else out.createNative.push({ key: a.key, f });
  }
  for (const n of native) {
    if (usedN.has(n.id)) continue;
    // Ours, but no longer in the plan: the other parent deleted it.
    if (n.tag) { out.deleteNative.push({ key: n.tag, nativeId: n.id }); continue; }
    out.createApp.push({ nativeId: n.id, f: fieldsOf(n) });
  }
  return out;
};
