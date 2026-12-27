/** Where the family data lives. Both values are public by design: the database rules decide who can read what. Set the address to "off" to build without accounts. */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://pxtsfnlxsyizpqwdtolg.supabase.co';
export const SERVER = { url: url === 'off' ? '' : url, key: process.env.EXPO_PUBLIC_SUPABASE_KEY || 'sb_publishable_2NccPu40Bcb9pkd0BKiFCQ_Hz3DBQL7' };
