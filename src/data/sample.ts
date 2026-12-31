/** A made-up family, so the app can be tried without an account. Dates move with today. */
import type { CalEvent, IconName, InboxItem, Need, Who } from '../core/types';
import { dayName, dayShort, MON, plus } from '../core/dates';
import { parse, type Ctx } from '../core/parse';
import { PEOPLE_COLORS as C, FUR, SKIN } from '../ui/theme';
import { fresh, stamp, type State } from './store';

const N = (...t: string[]): Need[] => t.map((x) => ({ t: x, on: false }));
export const sample = (today: string): State => {
  const s = fresh(), at = stamp(), T = s.t, u = { updatedAt: at };
  const d = (n: number) => plus(today, n);
  const next = (w: string, from = 0) => { let k = from; while (dayName(d(k)) !== w) k++; return d(k); };
  T.people = {
    mark: { ...u, id: 'mark', name: 'Mark', label: 'Dad', kind: 'adult', color: C.blue, hair: 'short', skin: SKIN[1], order: 0 },
    sarah: { ...u, id: 'sarah', name: 'Sarah', label: 'Mum', kind: 'adult', color: C.coral, hair: 'long', skin: SKIN[1], order: 1 },
    leo: { ...u, id: 'leo', name: 'Leo', label: '', kind: 'child', color: C.yellow, hair: 'spiky', skin: SKIN[1], order: 2, goal: 'film night', goalStars: 20 },
    mia: { ...u, id: 'mia', name: 'Mia', label: '', kind: 'child', color: C.green, hair: 'buns', skin: SKIN[1], order: 3, goal: 'a trip to the zoo', goalStars: 20 },
    biscuit: { ...u, id: 'biscuit', name: 'Biscuit', label: '', kind: 'pet', pet: 'dog', color: C.violet, hair: 'short', skin: FUR[0], order: 4 },
  };
  const E = (id: string, date: string, start: string, end: string, title: string, kid: Who, who: Who, icon: IconName, place = '', more: Partial<CalEvent> = {}) => { T.events[id] = { ...u, id, date, start, end, title, kid, who, back: who, icon, place, needs: [], repeat: 'none', ...more }; };
  E('school', plus(today, -14), '08:15', '09:00', 'School drop-off', 'all', 'mark', 'school', 'St Mary’s', { overrides: Object.fromEntries([1, 2, 4].map((k) => [d(k), { who: 'sarah' }])) });
  for (let k = 0; k < 10; k++) if (!['Saturday', 'Sunday'].includes(dayName(d(k)))) E('school' + k, d(k), '08:15', '09:00', 'School drop-off', 'all', k % 2 ? 'sarah' : 'mark', 'school', 'St Mary’s');
  delete T.events.school;
  E('ballet', today, '15:45', '16:30', 'Ballet', 'mia', 'sarah', 'dance', 'Studio 2', { repeat: 'weekly', needs: N('Ballet shoes') });
  E('swim', today, '16:30', '17:30', 'Swimming', 'leo', '', 'swim', 'Leisure Centre', { back: 'sarah', needs: N('Goggles', 'Towel'), repeat: 'weekly' });
  E('dinner', today, '18:30', '19:15', 'Family dinner', 'all', 'mark', 'eat', 'Home');
  E('groomer', today, '10:00', '11:00', 'Groomer', 'biscuit', 'mark', 'paw', 'Muddy Paws');
  E('vet', d(3), '17:30', '18:00', 'Vet visit', 'biscuit', '', 'paw', 'Oak Lane Vets', { needs: N('Vaccination card') });
  E('dentist', d(1), '15:45', '16:30', 'Dentist', 'mia', 'sarah', 'tooth', 'High Street Dental');
  E('piano', d(5), '17:00', '17:45', 'Piano lesson', 'mia', 'sarah', 'music', 'Music Room', { repeat: 'weekly', needs: N('Music book') });
  E('run', next('Saturday', 1), '09:00', '10:00', 'Morning run', 'mark', 'mark', 'run', 'Canal path');
  E('grandma', next('Sunday', 1), '13:00', '15:00', 'Lunch at Grandma’s', 'all', 'mark', 'eat', 'Grandma’s');
  E('club', d(2), '19:30', '20:30', 'Book club', 'sarah', 'sarah', 'book', 'Priya’s house');
  T.messages = {
    m1: { ...u, id: 'm1', eventId: 'swim', day: today, personId: 'sarah', t: 'I can collect him after ballet, but I can’t do both runs.', at: new Date(Date.now() - 72e5).toISOString() },
    m2: { ...u, id: 'm2', eventId: 'swim', day: today, personId: 'mark', t: 'Let me check my 4 o’clock.', at: new Date(Date.now() - 36e5).toISOString() },
  };
  ([['Fruit and veg', 'Avocados', 'sarah'], ['Fruit and veg', 'Bananas', 'leo'], ['Fruit and veg', 'Limes', 'mark'], ['Fridge', 'Milk', 'mark'], ['Fridge', 'Yoghurts', 'mia'], ['Cupboard', 'Taco shells', 'mark'], ['Cupboard', 'Flour for the bake sale', 'sarah']] as const).forEach(([aisle, t, personId], k) => { T.shopping['s' + k] = { ...u, id: 's' + k, aisle, t, personId, on: false, at }; });
  ([['Tacos', ['Coriander']], ['Pasta and peas', ['Pasta', 'Frozen peas']], ['Pizza night', ['Mozzarella', 'Pizza bases']], ['Chicken curry', ['Chicken', 'Rice']]] as const).forEach(([t, need], k) => { T.meals[d(k)] = { ...u, id: d(k), date: d(k), t, need: [...need] }; });
  ([['leo', 'Make bed', 'bed'], ['leo', 'Pack school bag', 'bag'], ['leo', 'Feed Biscuit', 'paw'], ['leo', 'Read 20 minutes', 'book'], ['mia', 'Make bed', 'bed'], ['mia', 'Brush teeth', 'tooth'], ['mia', 'Set the table', 'eat'], ['mia', 'Pack ballet bag', 'bag']] as const).forEach(([personId, t, icon], k) => { T.chores['c' + k] = { ...u, id: 'c' + k, personId, t, icon, order: k }; });
  const done = (c: string, p: string, date: string) => { const id = c + '-' + date; T.chore_done[id] = { ...u, id, choreId: c, personId: p, date }; };
  for (let k = 1; k <= 4; k++) { done('c0', 'leo', d(-k)); done('c2', 'leo', d(-k)); done('c3', 'leo', d(-k)); done('c4', 'mia', d(-k)); done('c5', 'mia', d(-k)); done('c6', 'mia', d(-k)); if (k < 4) done('c7', 'mia', d(-k)); }
  done('c0', 'leo', today); done('c2', 'leo', today); done('c4', 'mia', today); done('c7', 'mia', today);
  // Newest first on Today: a question waiting for an answer.
  T.asks = { q1: { ...u, id: 'q1', eventId: 'swim', day: today, leg: 'who', from: 'sarah', to: 'mark', state: 'open', at: new Date(Date.now() - 3e6).toISOString() } };
  T.activity = {
    a1: { ...u, id: 'a1', personId: 'sarah', t: 'Sarah moved the dentist to 3:45pm', d: `${dayName(d(1))}, was 3:15pm`, at: new Date(Date.now() - 54e5).toISOString() },
    a2: { ...u, id: 'a2', personId: 'leo', t: 'Leo fed Biscuit', d: 'One star earned', at: new Date(Date.now() - 9e6).toISOString() },
  };
  // The inbox goes through the real reader, not canned answers.
  const full = (x: string) => `${Number(x.slice(8))} ${MON[Number(x.slice(5, 7)) - 1]}`;
  const sat = next('Saturday', 1), tue = next('Tuesday', 4), fri = next('Friday', 5);
  const ctx: Ctx = { today, people: Object.values(T.people), hints: { 'u10 parents': 'leo' } };
  const read = (src: string, text: string, who: Who, from = ''): InboxItem[] => parse(text, { ...ctx, src: from }).map((x, k) => ({ ...x, who, id: src + k + text.length, src: src + (from ? ', ' + from : ''), text, at, reader: 'basic' as const }));
  s.inbox = [
    ...read('WhatsApp message', `Training moved indoors ${dayShort(tue)}, 6pm to 7pm in the Oakwood sports hall. Trainers not boots please!`, 'mark', 'U10 Parents'),
    ...read('WhatsApp message', `Match vs Rovers ${dayShort(sat)}, 9:30 to 11 at Oakwood Park Field 3. Bring blue kit and £3 cash`, 'mark', 'U10 Parents'),
    ...read('Email', `Our bake sale is on Friday ${full(fri)} from 2:30pm in the main hall. Please bring a cake!`, 'sarah', 'St Mary’s newsletter'),
  ];
  s.dms = [
    { id: 'd1', other: 'sarah', mine: false, t: 'Don’t tell Leo, but I’ve booked the climbing wall for his birthday.', at: new Date(Date.now() - 9e6).toISOString(), sent: true },
    { id: 'd2', other: 'sarah', mine: true, t: 'He’ll love it. I’ll sort the cake.', at: new Date(Date.now() - 84e5).toISOString(), sent: true },
  ];
  return { ...s, mode: 'sample', onboarded: true, me: 'mark', settings: { ...s.settings, ai: true } };
};
