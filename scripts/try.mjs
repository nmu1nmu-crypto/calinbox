/** Walks through the main jobs in a browser. Run `npm run build:web`, serve `dist`, then: node scripts/try.mjs http://127.0.0.1:8122 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const U = process.argv[2] || 'http://127.0.0.1:8122', exe = '/opt/pw-browsers/chromium';
const b = await chromium.launch({ executablePath: fs.existsSync(exe) ? exe : undefined });
const jobs = {
  async 'sort a lift'(p) { await p.getByLabel(/Dad takes Leo to Swimming/).click(); await see(p, 'You’re all set for today'); await see(p, /Dad is taking Leo/); await p.getByText('Undo').click(); await see(p, 'One lift to sort'); },
  async 'answer a lift question'(p) { await see(p, 'Can you take Leo?'); await p.getByText('Yes, I can').click(); await see(p, 'You’re all set for today'); await gone(p, 'Can you take Leo?'); },
  async 'say no to a lift question'(p) { await p.getByText('I can’t', { exact: true }).click(); await see(p, 'We’ll let Mum know'); await gone(p, 'Can you take Leo?'); await openSwim(p); await see(p, 'Dad can’t take them'); },
  async 'ask for a lift'(p) { await openSwim(p); await p.getByLabel(/^Taking: /).click(); await p.getByText('Ask Mum').click(); await see(p, 'Asked Mum'); await see(p, 'Waiting for Mum to say if they can take them'); },
  async 'approve, then undo'(p) { await go(p, '/inbox'); await p.getByText('Approve', { exact: true }).first().click(); await see(p, '2 new events'); await p.getByText('Undo').click(); await see(p, '3 new events'); },
  async 'correct in plain words'(p) { await go(p, '/inbox'); await p.getByText('Edit', { exact: true }).first().click(); await p.getByLabel('What’s wrong').fill('it’s 6:30 to 7:30'); await p.getByText('Fix it').click(); if ((await p.locator('input[type=time]').first().inputValue()) !== '18:30') throw Error('time not changed'); await p.getByText('Approve and add').click(); await see(p, '2 new events'); },
  async 'paste a message'(p) { await p.getByLabel('Add', { exact: true }).click(); await p.getByText('Paste a message').click(); await p.getByLabel('Message', { exact: true }).fill('Hi all, Mia’s party is Saturday 16 January 2pm to 4pm at Jump In. Please bring socks'); await p.getByText('Find the event').click(); await see(p, 'Found 1 event'); await see(p, /Sat 16 Jan, 2pm to 4pm/); await see(p, 'Jump In'); },
  async 'a pet’s vet visit'(p) { await p.getByLabel('Add', { exact: true }).click(); await p.getByText('Paste a message').click(); await p.getByLabel('Message', { exact: true }).fill('Biscuit is booked in at the vet on Saturday 16 January 2pm to 2:30pm'); await p.getByText('Find the event').click(); await see(p, 'Vet visit'); await see(p, 'Biscuit'); },
  async 'type one in'(p) { await p.getByLabel('Add', { exact: true }).click(); await p.getByText('Type it in').click(); await p.getByPlaceholder('What is it?').fill('Haircut'); await p.locator('input[type=time]').nth(0).fill('10:00'); await p.locator('input[type=time]').nth(1).fill('10:30'); await p.getByText('Approve and add').click(); await go(p, '/calendar'); await see(p, 'Haircut'); },
  async 'move one date only'(p) { await openSwim(p); await p.getByText('Edit', { exact: true }).click(); await p.locator('input[type=time]').nth(0).fill('17:00'); await p.locator('input[type=time]').nth(1).fill('18:00'); await p.getByText('Save', { exact: true }).click(); await p.getByText(/^Just /).click(); await see(p, /5pm to 6pm/); await p.reload(); await see(p, /5pm to 6pm/); },
  async 'remove every date'(p) { await openSwim(p); await p.getByText('Edit', { exact: true }).click(); await p.getByText('Remove event').click(); await p.getByText('Every date').click(); await see(p, 'You’re all set for today'); },
  async 'chat and tick what to bring'(p) { await openSwim(p); await p.getByLabel('Message the family').fill('I’ll do it'); await p.getByLabel('Send').click(); await see(p, 'I’ll do it'); const c = p.getByRole('checkbox', { name: 'Goggles' }); await c.click(); await p.waitForTimeout(400); await p.reload(); if ((await p.getByRole('checkbox', { name: 'Goggles' }).getAttribute('aria-checked')) !== 'true') throw Error('tick lost'); },
  async 'shopping'(p) { await go(p, '/household'); await p.getByLabel('Add to shopping').fill('bread, frozen peas'); await p.getByLabel('Add to list').click(); await see(p, 'Bakery'); await see(p, 'Freezer'); await p.getByRole('checkbox', { name: 'bread' }).click(); await p.getByText('Clear ticked items').click(); await gone(p, 'Bakery'); },
  async 'meal to shopping'(p) { await go(p, '/household'); await p.getByRole('tab', { name: 'Meals' }).click(); await p.getByText('Add coriander to shopping').click(); await see(p, 'On the shopping list'); await p.getByRole('tab', { name: 'Shopping' }).click(); await see(p, 'Coriander'); },
  async 'child’s screen'(p) { await go(p, '/household'); await p.getByRole('tab', { name: 'Chores' }).click(); await p.getByText('Hand the phone to Mia').click(); await see(p, 'Hi Mia!'); await p.waitForTimeout(400); await p.getByRole('checkbox', { name: 'Brush teeth' }).last().click(); await see(p, '18'); await p.getByText('Give back to a grown-up').click(); const [, x, y] = (await p.getByText(/^What is/).innerText()).match(/(\d+) times (\d+)/); await p.getByRole('button', { name: String(x * y), exact: true }).click(); await see(p, 'Household'); },
  async 'school dates'(p) { await go(p, '/school'); await p.getByPlaceholder(/INSET/).fill('INSET day: Friday 12 February\nHalf-term: Monday 15 to Friday 19 February\nSummer term starts Monday 12 April'); await p.getByText('Find the dates').click(); await see(p, 'Add 3 dates'); await see(p, /Fri 12 Feb, school closed/); await p.getByText('Add 3 dates').click(); await see(p, 'Added 3 dates'); },
  async 'hide a section'(p) { await go(p, '/settings'); await p.getByRole('switch', { name: 'Chores and stars' }).click(); await go(p, '/household'); await gone(p, 'Chores'); },
  async 'set up a new family'(p) {
    await go(p, '/settings'); await p.getByText('Set up my own family').click(); await p.getByText('Set up my family').click();
    const name = async (n) => { await p.getByLabel('First name or nickname').or(p.locator('input').first()).first().fill(n); await p.getByText('Done', { exact: true }).click(); await p.waitForTimeout(350); };
    await name('Asha'); await p.getByText('Child', { exact: true }).click(); await name('Ravi'); await p.getByText('Pet', { exact: true }).click(); await p.getByText('Cat', { exact: true }).click(); await p.getByLabel('Name', { exact: true }).or(p.locator('input').first()).first().fill('Tom'); await p.getByText('Done', { exact: true }).click(); await p.waitForTimeout(350); await p.getByText('Continue').click(); await see(p, 'Step 2 of 3'); await p.waitForTimeout(400); await p.getByText('Continue').last().click(); await see(p, 'Step 3 of 3'); await p.waitForTimeout(400); await p.getByText('Turn on reading').click(); await see(p, 'Nothing planned today'); await see(p, 'Ravi'); await p.waitForTimeout(300); await p.goto(U); await see(p, 'Nothing planned today');
  },
};
const see = (p, t) => p.getByText(t).locator('visible=true').first().waitFor({ timeout: 5000 });
const gone = async (p, t) => { await p.waitForTimeout(500); if (await p.getByText(t, { exact: true }).locator('visible=true').count()) throw Error(`"${t}" still showing`); };
const go = async (p, u) => { await p.waitForTimeout(300); await p.goto(U + u); };
const openSwim = async (p) => { await p.getByLabel(/^Swimming/).first().click(); await see(p, 'Chat about this'); };
const only = process.argv[3], queue = Object.entries(jobs).filter(([n]) => !only || n.match(only)); let bad = 0;
await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) {
  const [name, job] = queue.shift(), c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), err = []; p.setDefaultTimeout(7000); p.on('pageerror', (e) => err.push(e.message));
  try { await p.goto(U); await p.getByText('Look around with a sample family').click(); await see(p, 'One lift to sort'); await job(p); if (err.length) throw Error(err[0]); console.log('ok    ' + name); }
  catch (e) { bad++; console.log('FAIL  ' + name + ': ' + String(e.message).slice(0, 260).replace(/\n/g, ' ')); await p.screenshot({ path: `/tmp/fail-${name.replace(/\W/g, '')}.png` }).catch(() => {}); }
  await c.close();
} }));
await b.close(); process.exit(bad ? 1 : 0);
