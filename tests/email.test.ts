import { describe, expect, it } from 'vitest';
import { familyName, fileKind, plain, same } from '../supabase/functions/inbound-email/lib';

describe('forwarded email', () => {
  it('finds the family from any address, and only on our own domain', () => {
    expect(familyName([undefined, 'office@school.uk', 'K7M2ABCD-plum@in.calinbox.squareup365.com'], 'in.calinbox.squareup365.com')).toBe('k7m2abcd-plum');
    expect(familyName(['k7m2abcd-plum@evil.app', 'k7m2abcd-plum@in.calinbox.squareup365.com.evil.com'], 'in.calinbox.squareup365.com')).toBe('');
    expect(familyName(["x' or 1=1@in.calinbox.squareup365.com"], 'in.calinbox.squareup365.com')).toBe('');
  });
  it('goes by what a file is, not what it says it is', () => {
    expect(fileKind(new TextEncoder().encode('%PDF-1.7'))?.ext).toBe('pdf');
    expect(fileKind(new TextEncoder().encode('<html>'))).toBeNull();
  });
  it('turns a web-page email into plain text', () => {
    expect(plain('', '<style>p{}</style><p>Trip on Friday</p><p>Bring &pound;5 &amp; a coat</p>')).toBe('Trip on Friday\n\nBring £5 & a coat');
  });
  it('compares passwords exactly', () => { expect(same('abc', 'abc')).toBe(true); expect(same('ab', 'abc')).toBe(false); expect(same('', 'abc')).toBe(false); expect(same('abcd', 'abc')).toBe(false); });
});
