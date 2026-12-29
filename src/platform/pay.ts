/** Buying a plan through the App Store or Google Play. One plan covers everyone, so it belongs to the family, not the person who paid. */
import Purchases, { PACKAGE_TYPE, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import { payKey } from '../data/plan';
import { checkPaid } from '../data/remote';
import { get, set } from '../data/store';
import { PAY } from '../pay';

export interface Offer { id: string; name: string; price: string; per: string; trial: string; pack: PurchasesPackage }
let ready = '';
const open = async () => {
  const id = get().familyId || null;
  if (!ready) { Purchases.configure({ apiKey: payKey, appUserID: id }); ready = id || 'phone'; }
  else if (id && ready !== id) { await Purchases.logIn(id); ready = id; }
};
const keep = async (c: CustomerInfo) => { const e = c.entitlements.active[PAY.entitlement]; if (e) set({ paidUntil: e.expirationDate || '9999-01-01T00:00:00Z' }); await checkPaid(); return !!e; };
const UNIT: Record<string, string> = { DAY: 'day', WEEK: 'week', MONTH: 'month', YEAR: 'year' };
const span = (n: number, u: string) => `${n} ${UNIT[u] || u.toLowerCase()}${n === 1 ? '' : 's'}`;

export const offers = async (): Promise<Offer[]> => {
  await open(); const o = (await Purchases.getOfferings()).current;
  return (o?.availablePackages || []).map((p) => { const i = p.product.introPrice; return { id: p.identifier, name: p.packageType === PACKAGE_TYPE.ANNUAL ? 'Yearly' : p.packageType === PACKAGE_TYPE.MONTHLY ? 'Monthly' : p.product.title, price: p.product.priceString, per: p.packageType === PACKAGE_TYPE.ANNUAL ? 'a year' : p.packageType === PACKAGE_TYPE.MONTHLY ? 'a month' : '', trial: i && i.price === 0 ? `${span(i.periodNumberOfUnits, i.periodUnit)} free first` : '', pack: p }; });
};
/** True once the plan is active, false if the person changed their mind. */
export const buy = async (o: Offer): Promise<boolean> => { try { return await keep((await Purchases.purchasePackage(o.pack)).customerInfo); } catch (e) { if ((e as { userCancelled?: boolean }).userCancelled) return false; throw e; } };
export const restore = async (): Promise<boolean> => { await open(); return keep(await Purchases.restorePurchases()); };
