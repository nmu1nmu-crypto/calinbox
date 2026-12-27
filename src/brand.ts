/** The product name is still a working name. Change it here (and in app.json) and nowhere else.
 *  The web address and contact email are borrowed from squareUp365 while the name is being tested. To move, change them here, run
 *  `node scripts/emails.mjs` and paste the emails into Supabase again, then publish the website (see README). */
export const BRAND = {
  name: 'CalInbox',
  wordmark: ['Cal', 'Inbox'] as const,
  /** Email forwarding is built but not connected to a mail service yet, so the app doesn't show the address. */
  forwarding: false,
  mailDomain: 'in.calinbox.squareup365.com',
  site: 'https://calinbox.squareup365.com',
  contact: 'info@squareup365.com',
};
