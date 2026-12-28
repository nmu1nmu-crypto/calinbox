import { describe, expect, it } from 'vitest';
import { parse, type Ctx } from '../src/core/parse';
import { columns, lanes } from '../src/core/layout';
import { liftsToSort } from '../src/core/clash';
import type { Occ, Person, Pet } from '../src/core/types';

const P = (id: string, kind: Person['kind'], order: number, pet?: Pet): Person => ({ id, updatedAt: '', name: id.charAt(0).toUpperCase() + id.slice(1), label: '', kind, pet, color: '#fff', hair: 'short', skin: '#fff', order });
const mark = P('mark', 'adult', 0), leo = P('leo', 'child', 1), mia = P('mia', 'child', 2), rex = P('rex', 'pet', 3, 'dog'), tom = P('tom', 'pet', 4, 'cat');
const read = (text: string, people: Person[], more: Partial<Ctx> = {}) => parse(text, { today: '2027-01-13', people, ...more })[0];
const E = (id: string, kid: string, who = '', start = '10:00'): Occ => ({ id, key: id, day: '2027-01-13', date: '2027-01-13', start, end: start ? '11:00' : '', title: id, kid, who, back: '', icon: 'paw', place: '', needs: [], repeat: 'none', updatedAt: '' }) as Occ;

describe('pets in messages', () => {
  const all = [mark, leo, mia, rex, tom];
  it('finds the pet by name', () => {
    const d = read('Reminder: Rex is due his booster at the vet on Friday 22 January at 4pm', all);
    expect(d).toMatchObject({ kid: 'rex', title: 'Vet visit', icon: 'paw', date: '2027-01-22', start: '16:00' });
    expect(d.notes).not.toContain('Who is this for?');
  });
  it('works out which pet from the message', () => {
    expect(read('Your dog is booked in with our groomer on 22 January at 9am', all)).toMatchObject({ kid: 'rex', title: 'Groomer' });
    expect(read('Cattery drop off 22 January 9am', all)).toMatchObject({ kid: 'tom', title: 'Cattery' });
    expect(read('Vet appointment 22 January 9am', [mark, leo, mia, rex])).toMatchObject({ kid: 'rex' });
  });
  it('asks when it could be either pet', () => {
    const d = read('Vet appointment 22 January 9am', [mark, leo, rex, tom]);
    expect(d.kid).toBe('all'); expect(d.notes).toContain('Who is this for?');
  });
  it('leaves school messages with the children', () => {
    expect(read('A vet is visiting school on 22 January at 10am', [mark, leo, rex]).kid).toBe('leo');
    expect(read('Swimming on 22 January at 10am', [mark, leo, rex]).kid).toBe('leo');
    expect(read('Vet visit 22 January at 10am', [mark, leo]).kid).toBe('leo');
  });
  it('treats flea and worm treatment as an all day job', () => {
    expect(read('Flea and worming treatment due 22 January', all)).toMatchObject({ allDay: true, title: 'Flea and worm treatment' });
  });
});

describe('pets in the plan', () => {
  it('asks who is taking a pet, only when there is a time', () => {
    expect(liftsToSort([E('vet', 'rex'), E('drops', 'rex', '', ''), E('run', 'mark')], [mark, rex]).map((e) => e.id)).toEqual(['vet']);
    expect(lanes([E('vet', 'rex', 'mark')], [mark, rex]).blocks.map((b) => b.t)).toEqual(['vet', 'Takes Rex']);
    expect(lanes([E('vet', 'rex')], [mark, leo, rex]).asks.map((a) => a.person.id)).toEqual(['mark']);
  });
  it('gives a pet a column only on days it has a plan', () => {
    const all = [mark, leo, rex, tom];
    expect(columns([E('vet', 'rex')], all).map((p) => p.id)).toEqual(['mark', 'leo', 'rex']);
    expect(columns([], all).map((p) => p.id)).toEqual(['mark', 'leo']);
    expect(columns([E('vet', 'rex')], [mark, leo, mia, rex], 3).map((p) => p.id)).toHaveLength(3);
    expect(columns([E('vet', 'rex')], [mark, leo, mia, rex], 3).map((p) => p.id)).toContain('rex');
  });
});
