/**
 * Two-way sync between the family's plan and the chosen calendars on this phone (Apple, Google or Outlook,
 * whichever accounts the phone already has). This file only decides what to do; it touches nothing.
 */
import type { Occ } from './types';
import { diff } from './dates';

/** The parts that exist in both places. */
export interface Fields { title: string; date: string; endDate?: string; start: string; end: string; place: string }
/** `id` names one appearance: repeating events in the phone's calendar have one per date. */
export interface Native extends Fields { id: string; tag?: string }
/** What both sides looked like when they last matched. `cal` is the phone calendar it lives in. */
export interface Link { key: string; nativeId: string; base: Fields; cal?: string }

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

/** What the phone knows about the events its tags name. */
export interface Known {
  /** True when the event is, or was, in this plan. */
  has: (key: string) => boolean;
  /** Bring in tagged events the plan has never heard of. Only right when nobody else shares the plan. */
  adopt?: boolean;
}
export const plan = (occ: Occ[], native: Native[], links: Link[], from: string, to: string, known: Known = { has: () => true }): SyncPlan => {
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
    out.links.push({ ...l, nativeId: n!.id, base: merged });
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
    // A second copy of something still in the plan is left alone.
    if (n.tag && app.has(n.tag)) continue;
    // Ours, but no longer in the plan: the other parent deleted it.
    if (n.tag && known.has(n.tag)) { out.deleteNative.push({ key: n.tag, nativeId: n.id }); continue; }
    // Never heard of: most likely the other parent's phone added it and the news hasn't reached this one. Deleting it would delete it for both.
    if (n.tag && !known.adopt) continue;
    out.createApp.push({ nativeId: n.id, f: fieldsOf(n) });
  }
  return out;
};

export interface ManyPlan extends SyncPlan {
  /** Which calendar each appearance was read from. */
  calOf: Map<string, string>;
}
/**
 * The same for several calendars at once. `read` holds what each calendar contained; one that couldn't be read is left out,
 * and everything linked to it stays exactly as it is. New things from the plan go to one calendar, chosen by the caller.
 */
export const planMany = (occ: Occ[], read: Map<string, Native[]>, links: Link[], from: string, to: string, known?: Known): ManyPlan => {
  const inside = (l: Link) => diff(from, l.base.date) >= 0 && diff(l.base.date, to) >= 0, ok = new Map(read);
  for (const [cal, list] of read) {
    const ids = new Set(list.map((n) => n.id)), tags = new Set(list.map((n) => n.tag)), mine = links.filter((l) => l.cal === cal && inside(l));
    // Everything gone at once means a removed account, not many deliberate deletions
    if (mine.length > 3 && mine.every((l) => !ids.has(l.nativeId) && !tags.has(l.key))) ok.delete(cal);
  }
  const frozen = links.filter((l) => !l.cal || !ok.has(l.cal)), still = new Set(frozen.map((l) => l.key));
  const native = [...ok.values()].flat(), here = new Set(native.map((n) => n.id)), calOf = new Map<string, string>();
  for (const [cal, list] of ok) for (const n of list) calOf.set(n.id, cal);
  // An invitation can sit in two calendars. Losing one copy isn't a deletion while the other is there.
  const kept = new Set(links.filter((l) => here.has(l.nativeId)).map((l) => l.key));
  const live = links.filter((l) => l.cal && ok.has(l.cal) && !still.has(l.key) && !(inside(l) && !here.has(l.nativeId) && kept.has(l.key)));
  const theirs = new Set(links.filter((l) => still.has(l.key)).map((l) => l.nativeId));
  const usable = native.filter((n) => !theirs.has(n.id) && !still.has(n.tag || ''));
  const p = plan(occ.filter((o) => !still.has(o.key)), usable, live, from, to, known);
  const all = links.filter((l) => still.has(l.key));
  if (p.halted) return { ...p, links, calOf };

  // So does a copy this app made itself, in this calendar or on the other parent's phone.
  const taken = new Set(p.links.map((l) => l.nativeId)), pairs = new Set(p.links.map((l) => l.key + ' ' + calOf.get(l.nativeId))), inPlan = new Set(occ.map((o) => o.key)), copies: Link[] = [];
  for (const n of usable) {
    const cal = calOf.get(n.id) || ''; if (!n.tag || taken.has(n.id) || !inPlan.has(n.tag) || pairs.has(n.tag + ' ' + cal)) continue;
    pairs.add(n.tag + ' ' + cal); copies.push({ key: n.tag, nativeId: n.id, base: fieldsOf(n), cal });
  }

  // The second copy of an invitation joins the event that is already in the plan.
  const seen = new Map<string, { key: string; cals: Set<string> }>(), id = (f: Fields) => [f.date, f.start, f.end, f.title.trim().toLowerCase()].join('|');
  for (const l of [...p.links, ...all]) { const k = id(l.base), cal = l.cal || calOf.get(l.nativeId) || ''; const e = seen.get(k); if (e) e.cals.add(cal); else seen.set(k, { key: l.key, cals: new Set([cal]) }); }
  const createApp: SyncPlan['createApp'] = [], twins: Link[] = [], fresh = new Map<string, Set<string>>();
  for (const c of p.createApp) {
    const k = id(c.f), cal = calOf.get(c.nativeId) || '', e = seen.get(k), f = fresh.get(k);
    if (e && !e.cals.has(cal)) { e.cals.add(cal); twins.push({ key: e.key, nativeId: c.nativeId, base: c.f, cal }); }
    else if (!e && f && !f.has(cal)) f.add(cal); // joins next time, once the first copy is in the plan
    else { createApp.push(c); if (!e) fresh.set(k, new Set([cal])); }
  }
  return { ...p, createApp, calOf, links: [...p.links.map((l) => ({ ...l, cal: calOf.get(l.nativeId) || l.cal })), ...twins, ...copies, ...all] };
};
