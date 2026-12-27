import { describe, expect, it } from 'vitest';
import { applyNote, blank, parse, type Ctx } from '../src/core/parse';
const P = (id: string, name: string, label: string, kind: 'adult' | 'child') => ({ id, name, label, kind });
const ctx: Ctx = { today: '2027-01-13', people: [P('mark', 'Mark', 'Dad', 'adult'), P('sarah', 'Sarah', 'Mum', 'adult'), P('leo', 'Leo', '', 'child'), P('mia', 'Mia', '', 'child')] };
type W = { t?: string; d?: string; e?: string; s?: string; f?: string; p?: string; n?: string[]; k?: string; all?: boolean; x?: boolean; r?: string };
// Made-up messages in the style parents get. Not real ones: those need consent first.
const ONE: [string, W][] = [
  ['Training Thurs 14th 5pm to 6.15, Oakwood Park Field B. Shin pads and water please!', { t: 'Training', d: '2027-01-14', s: '17:00', f: '18:15', p: 'Oakwood Park Field B', n: ['Shin pads', 'Water'] }],
  ['Sat game 9:30 to 11 at Oakwood Park Field 3, bring blue kit and £3 referee cash', { t: 'Match', d: '2027-01-16', s: '09:30', f: '11:00', p: 'Oakwood Park Field 3', n: ['Blue kit', '£3 referee cash'] }],
  ['Our bake sale is on Friday 22 January from 2:30pm in the main hall. Cakes welcome!', { t: 'Bake sale', d: '2027-01-22', s: '14:30', f: '', p: 'Main hall' }],
  ['Winter Piano Recital, Sunday 7 February, 3pm to 4pm, Music Room', { t: 'Winter piano recital', d: '2027-02-07', s: '15:00', f: '16:00', p: 'Music Room' }],
  ['Party at Jump Zone on Sat 23 Jan, 2pm to 4pm. Please bring grip socks!', { t: 'Party', d: '2027-01-23', s: '14:00', f: '16:00', p: 'Jump Zone', n: ['Grip socks'] }],
  ['Year 5 museum trip Weds 20 Jan. Coach leaves 8:45am, back 3:15pm. Packed lunch and £5 please!', { t: 'Museum trip', d: '2027-01-20', s: '08:45', f: '15:15', n: ['Packed lunch', '£5'] }],
  ['Swim gala, Sunday 24 January, 10am to 12 noon, Leisure Centre pool. Bring towel and swim cap', { t: 'Swim gala', d: '2027-01-24', s: '10:00', f: '12:00', p: 'Leisure Centre pool', n: ['Towel', 'Swim cap'] }],
  ['Training is moved indoors next week: Tues 19 Jan, 6pm to 7pm in the Oakwood sports hall. Trainers not boots please!', { t: 'Indoor training', d: '2027-01-19', s: '18:00', f: '19:00', p: 'Oakwood sports hall', n: ['Trainers, not boots'] }],
  ['Reminder: INSET day Fri 12 Feb, school closed', { t: 'INSET day', d: '2027-02-12', all: true, s: '' }],
  ['Half term is Mon 15 to Fri 19 Feb', { t: 'Half-term', d: '2027-02-15', e: '2027-02-19', all: true }],
  ["Hi all! It's Ava's 7th birthday party on Saturday 30th January, 2-4pm at Soft Play World. RSVP by 20th Jan x", { t: 'Ava’s party', d: '2027-01-30', s: '14:00', f: '16:00', p: 'Soft Play World', n: ['Reply by Wed 20 Jan'] }],
  ['Swimming tomorrow is at 4:30 not 4. Leo needs goggles and a towel', { t: 'Swimming', d: '2027-01-14', s: '16:30', k: 'leo', n: ['Goggles', 'Towel'] }],
  ['[12/01/2027, 18:04:11] Priya: Reminder football training tomorrow 5-6pm, Oakwood Park', { t: 'Football training', d: '2027-01-13', s: '17:00', f: '18:00', p: 'Oakwood Park' }],
  ['Parents’ evening is on Tuesday 2nd February between 4 and 7pm. Please book by Friday 29th January.', { t: 'Parents’ evening', d: '2027-02-02', s: '16:00', f: '19:00', n: ['Reply by Fri 29 Jan'] }],
  ['Non-uniform day this Friday! £1 donation please', { t: 'Non-uniform day', d: '2027-01-15', all: true, n: ['£1 donation'] }],
  ['Match vs Riverside Rovers Sunday 17/1 KO 10.30, meet 10am at Riverside Rec Ground', { t: 'Match vs Riverside Rovers', d: '2027-01-17', s: '10:00', p: 'Riverside Rec Ground' }],
  ['No swimming this Thursday, the pool is closed', { t: 'Swimming', d: '2027-01-14', x: true }],
  ['Mia dentist appointment 28/01/27 at 3.45pm, High Street Dental', { t: 'Dentist', d: '2027-01-28', s: '15:45', k: 'mia', p: 'High Street Dental' }],
  ['Sports day has been moved from Friday 18 June to Tuesday 22 June, 1pm start on the school field', { t: 'Sports day', d: '2027-06-22', s: '13:00' }],
  ['World Book Day is Thursday 4 March. Children can come dressed as a character', { t: 'World Book Day', d: '2027-03-04', all: true }],
  ['Chess club every Tuesday 3:15 to 4:15 in term time, starting Tuesday 19 January, Library', { t: 'Chess club', d: '2027-01-19', s: '15:15', f: '16:15', r: 'term', p: 'Library' }],
  ['Year 6 residential Mon 8 - Wed 10 March. Kit: sleeping bag, torch, waterproofs', { t: 'Residential', d: '2027-03-08', e: '2027-03-10', n: ['Sleeping bag', 'Torch', 'Waterproofs'] }],
  ['Christmas fair on Saturday 4th December 11am-2pm in the playground', { t: 'Christmas fair', d: '2027-12-04', s: '11:00', f: '14:00', p: 'Playground' }],
  ['School disco 5.30pm-7pm on 11th Feb. Tickets £3', { t: 'School disco', d: '2027-02-11', s: '17:30', f: '19:00', n: ['£3'] }],
  ['Ballet show rehearsal Sun 31st Jan 1pm for 2 hours at Studio 2', { t: 'Ballet show', d: '2027-01-31', s: '13:00', f: '15:00', p: 'Studio 2' }],
  ['Flu vaccinations will take place on 3 February. Please return the consent form by 27 January.', { t: 'Vaccinations', d: '2027-02-03', n: ['Return the form by Wed 27 Jan'] }],
  ['Where: St Mary\'s Church Hall\nWhen: Sat 6 Feb, 10:00-12:00\nWhat: Cub Scouts jumble sale', { d: '2027-02-06', s: '10:00', f: '12:00', p: "St Mary's Church Hall" }],
  ['Can Leo come for a playdate on Saturday? 11 til 2 at ours', { t: 'Playdate', d: '2027-01-16', s: '11:00', f: '14:00', k: 'leo' }],
  // Second batch, written after the reader worked on the first, to see what it does with wording it hadn't met.
  ['Hi parents, just to let you know that U9s training is cancelled tomorrow due to a waterlogged pitch', { t: 'Training', d: '2027-01-14', x: true }],
  ['Gymnastics grading Saturday 13th March 9am - 12.30pm. Leotard and hair tied up please. Venue: Riverside Gym Club', { d: '2027-03-13', s: '09:00', f: '12:30', p: 'Riverside Gym Club' }],
  ['Dear Parents, Year 2 will be visiting the Science Museum on Tuesday 9th March. Children need to be in school by 8.15am and we will return at approximately 4.30pm. Please provide a packed lunch, a drink and a waterproof coat.', { d: '2027-03-09', s: '08:15', f: '16:30', n: ['Packed lunch', 'Drink', 'Waterproof coat'] }],
  ["Mia's violin lesson has been changed to Monday 25th January at 4pm", { t: 'Violin lesson', d: '2027-01-25', s: '16:00', k: 'mia' }],
  ['Tennis starts again on Weds 27th! 4-5pm, courts 1 and 2. Racket and water bottle needed', { d: '2027-01-27', s: '16:00', f: '17:00' }],
  ['Come and join us for our Easter assembly on 25/03/2027 at 9:15am in the school hall', { t: 'Easter assembly', d: '2027-03-25', s: '09:15', p: 'School hall' }],
  ['Football fixtures this weekend: Sunday, home to Kingsway, arrive 9.15 for a 9.45 kick off', { d: '2027-01-17', s: '09:15' }],
  ['Nursery photos on Mon 1st Feb from 9am, uniform please', { d: '2027-02-01', s: '09:00' }],
  ["Oliver is having a party at Laser Quest! Sunday 14 March, 11.30am til 1.30pm. Let us know by 1 March if you can make it", { t: 'Oliver’s party', d: '2027-03-14', s: '11:30', f: '13:30', p: 'Laser Quest' }],
  ['Doctors appt for Leo Fri 9.20am', { d: '2027-01-15', s: '09:20', k: 'leo' }],
  ['Break up on Wednesday 24 March at 1:30pm for the Easter holidays', { d: '2027-03-24' }],
  ['PTA quiz night Fri 5th Feb 7pm for 7.30 start, school hall, £5 per person, bring your own drinks', { d: '2027-02-05', s: '19:00', p: 'School hall' }],
];
describe('single messages', () => {
  it.each(ONE)('%s', (msg, w) => {
    const r = parse(msg, ctx); expect(r.length).toBe(1);
    const d = r[0], got: W = {}, want: W = {};
    const put = <K extends keyof W>(k: K, v: W[K]) => { if (w[k] !== undefined) { got[k] = v; want[k] = w[k]; } };
    put('t', d.title); put('d', d.date); put('e', d.endDate); put('s', d.start); put('f', d.end); put('p', d.place); put('k', d.kid); put('all', d.allDay); put('x', d.cancelled); put('r', d.repeat); put('n', d.needs.map((n) => n.t));
    expect(got).toEqual(want);
  });
});
describe('several events', () => {
  it('reads a newsletter', () => {
    const r = parse(`Subject: Fwd: St Mary's newsletter
From: office@example.sch.uk

Dear parents,
Key dates for this term:
- Tuesday 19 January: Year 3 class assembly, 9:10am in the main hall
- Friday 12 February: INSET day
- Monday 15 to Friday 19 February: Half term
- Thursday 4 March: World Book Day
Kind regards`, ctx);
    expect(r.map((d) => [d.title, d.date, d.endDate, d.start])).toEqual([['Class assembly', '2027-01-19', undefined, '09:10'], ['INSET day', '2027-02-12', undefined, ''], ['Half-term', '2027-02-15', '2027-02-19', ''], ['World Book Day', '2027-03-04', undefined, '']]);
  });
  it('reads a flyer with headings', () => {
    const r = parse('Swim gala\nSunday 24 January, 10am\nSchool disco\nFriday 5 February, 5pm to 6:30pm', ctx);
    expect(r.map((d) => [d.title, d.date, d.start])).toEqual([['Swim gala', '2027-01-24', '10:00'], ['School disco', '2027-02-05', '17:00']]);
  });
});
describe('things that need care', () => {
  it('flags a weekday that does not match the date', () => expect(parse('Trip on Thursday 15 October 2025 at 9am', ctx)[0].notes[0]).toMatch(/says Thursday, but 15 October is a Wednesday/));
  it('flags an unclear "next Friday"', () => { const d = parse('Party next Friday 4pm', ctx)[0]; expect(d.date).toBe('2027-01-22'); expect(d.notes.join()).toMatch(/could mean/); });
  it.each(['Thanks so much for having us!', 'Has anyone got a spare PE kit, age 7-8?', 'The bus is running late', 'Does anyone know a good plumber? £50 max', ''])('finds nothing in "%s"', (m) => expect(parse(m, ctx)).toEqual([]));
  it('does not read a price or an age as a time', () => { const d = parse('Party for ages 5 to 7 on Sat 23 Jan. Cost £3.50', ctx)[0]; expect(d.start).toBe(''); });
  it('learns who a group is about', () => expect(parse('Training Thurs 14th 5pm', { ...ctx, src: 'U10 Parents', hints: { 'u10 parents': 'leo' } })[0].kid).toBe('leo'));
  it('rolls into next year', () => expect(parse('Panto trip 9 January at 1pm', { ...ctx, today: '2026-12-27' })[0].date).toBe('2027-01-09'));
});
describe('fix with a note', () => {
  const d = { ...blank('2027-01-14'), title: 'Training', start: '17:00', end: '18:15' };
  it.each([
    ['It’s 5:30 not 5', { start: '17:30', end: '18:45' }], ['ends at 6.30', { start: '17:00', end: '18:30' }], ["it's Friday not Thursday", { date: '2027-01-15' }],
    ["It's for Mia", { kid: 'mia' }], ['Mum is taking', { who: 'sarah' }], ['5.30 to 7', { start: '17:30', end: '19:00' }], ['it’s 6', { start: '18:00' }], ['call it Football', { title: 'Football' }],
  ])('%s', (n, want) => expect(applyNote(d, n, ctx).draft).toMatchObject(want));
  it('says so when it can’t tell', () => expect(applyNote(d, 'hmm that looks odd', ctx)).toMatchObject({ draft: d, said: expect.stringMatching(/couldn’t/) }));
});
