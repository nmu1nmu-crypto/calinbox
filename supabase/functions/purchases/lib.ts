/** Family ids named anywhere in RevenueCat's message, including both sides of a purchase that moved. */
export const familiesIn = (e: any): string[] => {
  const all = [e?.app_user_id, e?.original_app_user_id, ...(e?.aliases || []), ...(e?.transferred_from || []), ...(e?.transferred_to || [])];
  return [...new Set(all.filter((x): x is string => typeof x === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x)))].slice(0, 10);
};
/** When the plan runs out, or null if there has never been one. A failed payment keeps the plan while the shop tries again. */
export const paidUntil = (body: any): string | null => {
  const e = body?.subscriber?.entitlements?.family; if (!e) return null;
  if (e.expires_date === null) return '9999-01-01T00:00:00Z';
  return [e.expires_date, e.grace_period_expires_date].filter((x: unknown): x is string => typeof x === 'string' && !Number.isNaN(Date.parse(x))).sort((a, b) => Date.parse(b) - Date.parse(a))[0] || null;
};
/** Compares two secrets without giving away how much of a guess was right. */
export const same = (a: string, b: string) => { const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b); let d = x.length ^ y.length; for (let i = 0; i < x.length; i++) d |= x[i] ^ (y[i % (y.length || 1)] ?? 0); return d === 0; };
