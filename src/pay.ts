/** Paid plans. Off until RevenueCat's public keys are set, and then the free limit starts too. The price comes from the App Store or Google Play. */
export const PAY = {
  ios: process.env.EXPO_PUBLIC_PAY_IOS || '',
  android: process.env.EXPO_PUBLIC_PAY_ANDROID || '',
  /** RevenueCat's name for what a plan unlocks. The server's "purchases" function looks for the same one. */
  entitlement: 'family',
  /** Messages, photos and emails read each month without a plan. A proposal, not agreed yet. */
  freeReads: 10,
};
