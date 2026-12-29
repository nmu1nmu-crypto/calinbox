import { expect, it } from 'vitest';
import { familiesIn, paidUntil, same } from '../supabase/functions/purchases/lib';

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222';
it('finds the families a purchase is about, on both sides of a move', () => {
  expect(familiesIn({ app_user_id: '$RCAnonymousID:x', aliases: [A], original_app_user_id: A })).toEqual([A]);
  expect(familiesIn({ transferred_from: [A], transferred_to: [B] })).toEqual([A, B]); expect(familiesIn(undefined)).toEqual([]); expect(familiesIn({ app_user_id: '../x' })).toEqual([]);
});
it('works out when the plan ends', () => {
  const sub = (family: object) => ({ subscriber: { entitlements: { family } } });
  expect(paidUntil({ subscriber: { entitlements: {} } })).toBeNull(); expect(paidUntil(sub({ expires_date: '2027-01-01T00:00:00Z' }))).toBe('2027-01-01T00:00:00Z');
  expect(paidUntil(sub({ expires_date: '2027-01-01T00:00:00Z', grace_period_expires_date: '2027-01-17T00:00:00Z' }))).toBe('2027-01-17T00:00:00Z'); expect(paidUntil(sub({ expires_date: null }))).toMatch(/^9999/);
});
it('compares secrets', () => { expect([same('abc', 'abc'), same('abc', 'abd'), same('ab', 'abc'), same('abcabc', 'abc'), same('', 'abc')]).toEqual([true, false, false, false, false]); });
