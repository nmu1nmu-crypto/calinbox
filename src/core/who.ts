/** Whose plan it is. `kid` is the first person and `also` holds any others, so phones on an older version still show the plan. */
import type { ID, Person, Who } from './types';

export interface For { kid: Who; also?: ID[] }
type P = Pick<Person, 'id' | 'kind'>;

export const forIds = (e: For): Who[] => (e.kid && e.kid !== 'all' ? [...new Set([e.kid, ...(e.also || [])])] : [e.kid]);
export const isFor = (e: For, id: Who) => forIds(e).includes(id);
/** The same plan can be for both: anything for everyone, or with a person in common. */
export const overlap = (a: For, b: For) => a.kid === 'all' || b.kid === 'all' || forIds(a).some((x) => isFor(b, x));
export const setFor = (ids: Who[]): { kid: Who; also: ID[] } => (!ids.length || ids.includes('all') ? { kid: 'all', also: [] } : { kid: ids[0], also: ids.slice(1) });
/** Tapping a face adds or removes that person. Nobody left means everyone. The order follows the faces on screen. */
export const toggleFor = (e: For, id: Who, order: Who[]) => {
  if (id === 'all') return setFor(['all']);
  const now = forIds(e).filter((x) => x !== 'all'), next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
  return setFor([...next].sort((a, b) => order.indexOf(a) - order.indexOf(b)));
};
/** Who is going, and which of them need someone to take them. A grown-up who is going takes the others. */
export const going = <T extends P>(e: For, people: T[]) => {
  const all = forIds(e).flatMap((id) => people.find((p) => p.id === id) || []), taken = all.filter((p) => p.kind !== 'adult');
  return { all, taken, alone: taken.length > 0 && taken.length === all.length };
};
/** Grown-ups going on their own need nobody to take them. */
export const noDriver = (e: For, people: P[]) => { const g = going(e, people); return g.all.length > 0 && !g.taken.length; };
export const list = (names: string[]) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]);
