/** Two phones share one family through the real server. Needs a web build in `dist` (npm run build:web) and two test accounts whose
 *  sign-in codes are already known, because this never sends email:
 *  node scripts/two-phones.mjs first@example.com 123456 second@example.com 654321 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const [e1, c1, e2, c2] = process.argv.slice(2), dir = path.resolve('dist'), box = '/opt/pw-browsers/chromium';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((q, r) => { let f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dir, 'index.html'); r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const U = `http://127.0.0.1:${server.address().port}`;
const b = await chromium.launch(fs.existsSync(box) ? { executablePath: box } : { channel: 'chrome' });
const see = (p, t) => p.getByText(t).locator('visible=true').first().waitFor({ timeout: 15000 });
const tap = async (p, t) => { await p.waitForTimeout(500); await p.getByText(t, { exact: true }).locator('visible=true').last().click(); };
const phone = async (name) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(); p.setDefaultTimeout(15000); p.name = name;
  p.on('pageerror', (e) => console.log(`${name} page error: ${e.message}`));
  p.on('response', (r) => { if (r.status() >= 400 && r.url().includes('supabase')) console.log(`${name} ${r.status()} ${new URL(r.url()).pathname}`); });
  await c.addInitScript(() => { window.sent = []; navigator.share = async (x) => { window.sent.push(x.text); }; });
  await p.route('**/auth/v1/otp*', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '{}' }));
  await p.goto(U); return p;
};
const signIn = async (p, email, code) => {
  await tap(p, /^(Continue with email|Sign in or create an account)$/); await p.getByPlaceholder('you@example.com').fill(email); await tap(p, 'Send me a code');
  await see(p, 'Check your email'); await p.waitForTimeout(400); await p.locator('input:visible').last().fill(code); await tap(p, 'Continue'); await see(p, 'Joining someone?');
};
const person = async (p, name) => { await p.waitForTimeout(400); await p.locator('input:visible').first().fill(name); await tap(p, 'Done'); };
const last = (p) => p.waitForFunction(() => window.sent.at(-1), null, { timeout: 15000 }).then((x) => x.jsonValue());
/** Steps that later ones don't need are marked `alone`, so one failure doesn't hide the next. */
const step = async (name, f, alone) => { const t = Date.now(); try { await f(); } catch (e) { if (!alone) throw e; failed = true; console.log(`FAIL  ${name}: ${String(e.message).slice(0, 200)}`); return; } console.log(`ok    ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`); };
let A, B, failed = false;
try {
  A = await phone('first'); B = await phone('second');
  await step('sign in on two phones', () => Promise.all([signIn(A, e1, c1), signIn(B, e2, c2)]));
  await step('first sets up the family', async () => {
    await tap(A, 'Start a new family'); await person(A, 'Asha'); await tap(A, 'Grown-up'); await person(A, 'Ben'); await tap(A, 'Child'); await person(A, 'Ravi');
    await tap(A, 'Continue'); await see(A, 'Step 2 of 3'); await tap(A, 'Continue'); await see(A, 'Step 3 of 3'); await tap(A, 'Turn on reading'); await see(A, 'Nothing planned today');
  });
  await step('first invites, second joins', async () => {
    await A.waitForTimeout(2500); await A.goto(U + '/family?edit=1'); await A.getByLabel('Edit Ben').click(); await tap(A, 'Invite Ben');
    const code = (await last(A)).match(/invite: (\w{5} \w{5})/)[1]; await B.locator('input:visible').last().fill(code); await tap(B, 'Join family'); await B.waitForTimeout(1500);
    if (await B.getByText('Turn on reading').locator('visible=true').count()) await tap(B, 'Turn on reading'); await see(B, 'Ravi');
  });
  await step('first adds an event, second sees it without reloading', async () => {
    await A.goto(U + '/today'); await A.getByLabel('Add', { exact: true }).click(); await tap(A, 'Type it in'); await A.getByPlaceholder('What is it?').fill('Dentist');
    await A.locator('input[type=time]').nth(0).fill('23:00'); await A.locator('input[type=time]').nth(1).fill('23:30'); await tap(A, 'Approve and add'); await see(B, 'Dentist');
  });
  await step('second sends a message, first sees it', async () => {
    await A.goto(U + '/today'); await A.getByLabel(/^Dentist/).first().click(); await B.getByLabel(/^Dentist/).first().click();
    await B.getByLabel('Message the family').fill('I can take Ravi'); await B.getByLabel('Send').click(); await see(A, 'I can take Ravi');
  }, true);
  await step('sitter link shows initials, not names', async () => {
    await A.goto(U + '/sitter'); await tap(A, 'Send the link'); const token = (await last(A)).match(/\/s\/(\S+)/)[1], S = await phone('sitter'); await S.goto(`${U}/s/${token}`); await see(S, 'Dentist');
    if (/Asha|Ravi|Ben/.test(await S.locator('body').innerText())) throw Error('a name is showing'); }, true);
} catch (e) { failed = true; console.log('FAIL  ' + String(e.message).slice(0, 600)); for (const p of [A, B]) if (p) { await p.screenshot({ path: `two-phones-${p.name}.png` }).catch(() => {}); console.log(`${p.name} is at ${p.url()}: ${(await p.locator('body').innerText().catch(() => '')).slice(0, 300).replace(/\n/g, ' | ')}`); } }
for (const p of [A, B]) if (p) try { await p.goto(U + '/settings'); await tap(p, 'Delete my account'); await tap(p, 'Delete'); await see(p, 'Everyone’s day, side by side'); console.log(`ok    ${p.name} deletes the account`); } catch (e) { failed = true; console.log(`FAIL  ${p.name} deleting: ` + String(e.message).slice(0, 200)); }
await b.close(); server.close(); process.exit(failed ? 1 : 0);
