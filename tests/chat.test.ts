import { describe, expect, it } from 'vitest';
import { merge } from '../src/core/merge';
import { chatText } from '../src/core/chat';
import { parse, type Ctx } from '../src/core/parse';
const P = (id: string, name: string, kind: 'adult' | 'child') => ({ id, name, label: '', kind });
const ctx: Ctx = { today: '2026-12-31', people: [P('mark', 'Mark', 'adult'), P('leo', 'Leo', 'child'), P('mia', 'Mia', 'child')] };
const one = (t: string, c = ctx) => { const r = parse(t, c); expect(r).toHaveLength(1); return r[0]; };
const nye = 'Going to Tom and Jo\'s on Dec 32st nye at 6pm.';
// Text as a phone reads it from pictures of chats. Names and messages are made up.
describe('a chat screenshot', () => {
  it.each([
    ['sent time on its own line', `Today\n${nye}\nMark and Ann\n00:44 ✓✓\n000`], ['ticks read as letters', `Today\n${nye} Mark\nand Ann\n00:44 W\n+\n000`],
    ['sent time joined to the last line', `Today\n${nye}\nMark and Ann 00:44 //`], ['icons first', `000\nToday\n${nye} Mark and Ann\n00:44`],
    ['no ticks, cropped', `${nye}\nMark and Ann\n00:44`], ['12-hour clock', `Today\n${nye}\nMark and Ann\n12:44 am`], ['a round minute', `Today\n${nye}\nMark and Ann 00:45`],
    ['a round minute, cropped', `${nye}\nMark and Ann\n00:45`], ['a phone clock at the top', `01:02\nAnn\nonline\nToday\n${nye}\n00:44 ✓✓\nMessage`], ['edited', `Today\n${nye}\nEdited 00:44 ✓✓`],
    ['exactly as Apple reads tests/pictures/chat.png', "Today\nGoing to Tom and Jo's on Dec 32st\nnye at 6pm. Mark and Ann\n00:44 vV\n+"], ['a name split over two lines', "Today\nGoing to Tom and\nJo's on Dec 32st nye at 6pm.\n00:44 vV"],
  ])('uses the time in the message: %s', (_, t) => {
    const d = one(t);
    expect([d.title, d.date, d.start, d.end]).toEqual(["Going to Tom and Jo's", '2026-12-31', '18:00', '']);
    expect(d.notes.join()).toMatch(/32 December, which isn’t a real date/);
  });
  it('reads "tomorrow" from the day it was sent', () => {
    expect(one('Yesterday\nSwimming tomorrow at 4pm\n09:12').date).toBe('2026-12-31');
    expect(one('Tuesday\nSwimming tomorrow at 4pm\n09:12').date).toBe('2026-12-30');
    expect(one('28 December 2026\nSwimming tomorrow at 4pm\n09:12 ✓✓').date).toBe('2026-12-29');
    expect(one('Tue 29 Dec at 14:32\nSwimming tomorrow at 4pm\nDelivered').date).toBe('2026-12-30');
  });
  it('keeps messages from different days apart', () => expect(parse('U9 Parents\nYesterday\nSam\nTraining tomorrow 5pm\n18:21\nToday\nMatch on Saturday 10am\n08:03', ctx).map((d) => [d.title, d.date, d.start])).toEqual([['Training', '2026-12-31', '17:00'], ['Match', '2027-01-02', '10:00']]));
  it('leaves the time empty when only the sent time is there', () => expect(one('Today\nParty on Saturday at Jump Zone!\n14:07')).toMatchObject({ title: 'Party', date: '2027-01-02', start: '' }));
  it('takes the day it was sent when none is named, and says so', () => { const d = one('Today\nDinner at 7pm?\n14:07'); expect(d).toMatchObject({ date: '2026-12-31', start: '19:00' }); expect(d.notes.join()).toMatch(/didn’t say which day/); });
  it('finds nothing in ordinary chat', () => expect(parse('Today\nThanks so much for having us!\n21:14 ✓✓\nAnytime x\n21:16', ctx)).toEqual([]));
  it('keeps a time that ends a line', () => {
    expect(one('Today\nTraining tomorrow\nkick off 10:45\nOakwood Park\n19:22').start).toBe('10:45');
    expect(one('Trip on Sat 9 January, train leaves 10:43').start).toBe('10:43');
  });
  it('gives the phone’s AI the messages alone', () => expect(chatText(`000\nToday\n${nye}\n00:44 ✓✓\nMessage`, '2026-12-31')).toBe(nye));
  it('stops the phone’s AI using the sent time or a button', () => expect(merge([{ title: '000', date: '2026-12-31', start: '00:44' }], `Today\n${nye}\n00:44 ✓✓\n000`, ctx)[0]).toMatchObject({ title: "Going to Tom and Jo's", start: '18:00' }));
});
describe('a flyer is not a chat', () => {
  it('keeps a time on its own line', () => expect(one('Swim gala\nSunday 24 January\n10:00')).toMatchObject({ title: 'Swim gala', date: '2027-01-24', start: '10:00' }));
  it('keeps start and end on their own lines', () => expect(one('School disco\nFriday 5 February\n17:00\nto\n18:30\nMain hall').start).toBe('17:00'));
});
// A day just gone is kept and marked as passed, the same as for "26 December".
it.each([['Party on New Year’s Eve at 8pm', '2026-12-31'], ['Lunch on New Year\'s Day at 1pm', '2027-01-01'], ['Walk on Boxing Day 11am', '2026-12-26'], ['Church on Christmas Eve 4pm', '2026-12-24']])('%s', (t, date) => expect(one(t).date).toBe(date));
