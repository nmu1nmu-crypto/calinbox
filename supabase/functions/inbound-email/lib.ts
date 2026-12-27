/** The family name in front of our own domain, from any of the addresses an email was sent to. */
export const familyName = (to: unknown[], domain: string): string => {
  for (const t of to) { const m = String(t || '').toLowerCase().trim().match(/^([a-z0-9]{8}-[a-z]{3,6})(?:\+[^@]*)?@(.+)$/); if (m && m[2] === domain.toLowerCase()) return m[1]; }
  return '';
};
/** What a file really is, from its first bytes. The sender's own label isn't trusted. */
export const fileKind = (b: Uint8Array): { ext: string; type: string } | null => {
  const is = (...x: number[]) => x.every((v, k) => b[k] === v);
  return is(0x25, 0x50, 0x44, 0x46) ? { ext: 'pdf', type: 'application/pdf' } : is(0xff, 0xd8, 0xff) ? { ext: 'jpg', type: 'image/jpeg' } : is(0x89, 0x50, 0x4e, 0x47) ? { ext: 'png', type: 'image/png' } : null;
};
export const plain = (text: unknown, html: unknown): string => {
  if (typeof text === 'string' && text.trim()) return text.trim();
  return String(html || '').replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, '').replace(/<\/p>/gi, '\n\n').replace(/<(br|\/div|\/tr|\/li|\/h\d)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&pound;/g, '£').replace(/&#(\d+);/g, (_, n) => { try { return String.fromCodePoint(Number(n)); } catch { return ' '; } }).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, '’').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
};
/** Compares without giving away, by timing, how much was right. */
export const same = (a: string, b: string): boolean => { let d = a.length ^ b.length; for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i % (a.length || 1)) || 0) ^ b.charCodeAt(i); return d === 0; };
