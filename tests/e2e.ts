/** Drives a running staging server in real browsers. Usage: BASE=http://localhost:3100 npm run e2e */
import { chromium, type Page } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:3100', only = process.argv[2];
fs.mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const errors: string[] = [];
async function open(name: string, lang = 'en', w = 390, h = 844) {
  const c = await b.newContext({ viewport: { width: w, height: h }, permissions: ['camera', 'microphone'], deviceScaleFactor: 1.5 }); c.setDefaultTimeout(15000);
  await c.addInitScript(l => { if (!localStorage.getItem('lang')) localStorage.setItem('lang', l); }, lang);
  const p = await c.newPage(); p.on('pageerror', e => errors.push(`${name}: ${e.message}`)); p.on('console', m => { if (m.type() === 'error' && !/status of 4\d\d/.test(m.text())) errors.push(`${name}: ${m.text()}`); });
  return p;
}
const shot = async (p: Page, n: string) => { await p.screenshot({ path: `shots/${n}.png` }); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) errors.push(`${n}: page is ${o}px too wide`); };
const btn = (p: Page, n: string | RegExp) => p.getByRole('button', { name: n });
async function demo(p: Page, as: string) { await p.goto(BASE + '/start'); await btn(p, as).click(); }
async function signUp(p: Page, phone: string, host: boolean, alias: string) {
  await p.goto(BASE + '/start' + (host ? '?as=host' : '')); await p.getByRole('textbox').first().fill(phone); await p.locator('button[type=submit]').click();
  const code = await p.locator('form .num').textContent(); await p.locator('input.code').fill(code!); await p.locator('button[type=submit]').click();
  if (!host) await p.locator('.pick').first().click();
  await p.waitForSelector('input[type=date]'); await p.locator('input').first().fill(alias); await p.locator('input[type=date]').fill('1998-04-12'); await p.locator('.chips').nth(0).locator('button').first().click(); await p.locator('.chips').nth(1).locator('button').nth(4).click();
  await p.locator('.btn.main').click(); await p.locator('input[type=checkbox]').check();
}
/** Skips cards one at a time, waiting for each to really change. */
async function reach(p: Page, name: string) { for (;;) { const now = await p.locator('.top-card').getAttribute('aria-label'); if (now === name) return; await btn(p, 'Skip').click(); await p.waitForFunction(x => document.querySelector('.top-card')?.getAttribute('aria-label') !== x, now); } }
const money = async (p: Page) => (await p.evaluate(() => fetch('/api/me').then(r => r.json()))) as any;

const runs: Record<string, () => Promise<void>> = {
  async landing() {
    await Promise.all([['en', 390], ['hi', 390], ['ta', 390], ['en', 1280], ['ta', 320]].map(async ([l, w]) => { const p = await open('landing', l as string, w as number, w === 1280 ? 860 : 844); await p.goto(BASE); await p.waitForSelector('.live'); await p.waitForTimeout(3000); await shot(p, `land-${l}-${w}`); if (w !== 320) { for (const v of await p.locator('video').all()) { await v.scrollIntoViewIfNeeded(); await v.evaluate((x: HTMLVideoElement) => new Promise<void>((ok, no) => { const i = setInterval(() => { if (x.currentTime > 0.2) { clearInterval(i); ok(); } }, 50); setTimeout(() => no(new Error('video did not play: ' + x.src)), 8000); })); } await p.screenshot({ path: `shots/land-full-${l}-${w}.png`, fullPage: true }); } }));
  },
  async pages() {
    const PAGES = ['how-it-works', 'pricing', 'safety', 'for-women', 'questions'];
    await Promise.all([['en', 1280], ['hi', 390], ['ta', 390], ['ta', 320], ['ta', 1024]].map(async ([l, w]) => { const p = await open('pages-' + l + w, l as string, w as number, 860), titles = new Set<string>();
      for (const x of PAGES) { const r = await p.goto(`${BASE}/${x}`); assert.equal(r!.status(), 200); await p.waitForSelector('.lp h1'); await p.waitForTimeout(3800); titles.add(await p.title()); assert.match(await p.title(), /Fumble/); const body = await p.locator('body').innerText(); assert.doesNotMatch(body, /\b[a-z]{1,3}_\w+|Baatpesu|\{\w\}/); await shot(p, `page-${x}-${l}-${w}`); if (w !== 320) await p.screenshot({ path: `shots/page-${x}-${l}-${w}.png`, fullPage: true }); } assert.equal(titles.size, PAGES.length); }));
  },
  async clicks() {
    const p = await open('menu'); await p.goto(BASE); await btn(p, 'Menu').click(); await p.waitForTimeout(300); await shot(p, 'menu'); await p.locator('.drop').getByRole('link', { name: 'For women' }).click(); await p.waitForURL(/for-women/); assert.equal(await p.locator('.drop').count(), 0);
    const pay = async () => p.locator('output').textContent(); assert.equal(await pay(), '₹1,184'); await p.locator('.calc input').first().fill('10'); assert.equal(await pay(), '₹1,688');
    await p.goto(BASE + '/pricing'); const slip = async () => (await p.locator('.slip dd').allTextContents()).join(); assert.equal(await slip(), '₹50,₹50,₹0'); await btn(p, 'She says no').click(); assert.equal(await slip(), '₹50,₹0,₹50'); await btn(p, /6 minutes/).click(); assert.equal(await slip(), '₹50,₹20,₹30');
    await btn(p, '₹1,000').click(); assert.deepEqual(await p.locator('.gets strong').allTextContents(), ['20', '13', '2']); await btn(p, '₹150').click(); assert.deepEqual(await p.locator('.gets strong').allTextContents(), ['3', '2']);
    await p.goto(BASE + '/how-it-works'); await btn(p, 'Cricket').click(); await p.locator('.big', { hasText: 'Dhoni' }).waitFor(); await p.locator('.duet').scrollIntoViewIfNeeded(); await p.locator('.b-n.yes', { hasText: 'Simran said yes' }).waitFor(); await p.locator('.b.her', { hasText: 'Main bhi' }).waitFor();
    await p.goto(BASE + '/questions'); await btn(p, 'Is this a dating app?').click(); await p.locator('.pair .b.her', { hasText: 'never promise' }).waitFor(); await shot(p, 'ask-us'); await p.getByRole('searchbox').fill('refund'); assert.ok(await p.locator('.qgroup details').count() >= 1); await p.getByRole('searchbox').fill('zzzz'); await p.locator('[role=status]', { hasText: 'Nothing' }).waitFor();
    const d = await open('nav', 'en', 1280, 860); await d.goto(BASE); await d.locator('.who button').nth(1).scrollIntoViewIfNeeded(); await d.locator('.who button').nth(1).click(); await d.locator('.b.her', { hasText: 'Gabba' }).waitFor(); await d.locator('.duet').screenshot({ path: 'shots/listen.png' }); await d.goto(BASE + '/for-women'); await d.locator('.duet').scrollIntoViewIfNeeded(); await d.locator('.ask-c.on').waitFor(); await d.locator('.duet').screenshot({ path: 'shots/incoming.png' }); await d.goto(BASE); for (const [n, u] of [['Pricing', /pricing/], ['Safety', /safety/], ['Questions', /questions/]] as const) { await d.locator('.wide').getByRole('link', { name: n }).click(); await d.waitForURL(u); assert.equal(await d.locator('.wide [aria-current=page]').textContent(), n); }
  },
  async profiles() {
    const p = await open('profiles'); await demo(p, 'As a man'); await p.waitForSelector('.top-card'); const d = await p.evaluate(() => fetch('/api/discover').then(r => r.json())) as any, ids = d.hosts.filter((h: any) => /^demo-host-/.test(h.id)); assert.equal(ids.length, 24); assert.ok(ids.every((h: any) => h.demo)); assert.equal(new Set(ids.map((h: any) => h.alias)).size, 24);
    const art = new Set<string>(), names: string[] = []; for (let i = 0; i < 24; i++) { const c = p.locator('.top-card'), n = await c.getAttribute('aria-label'); names.push(n!); art.add((await c.locator('svg.face').innerHTML()).replace(/p[0-9a-z]{5,8}[blscvn]\b/g, '')); assert.ok(await c.locator('.tst').count()); if (i % 6 === 2) await shot(p, 'card-' + i); await btn(p, 'Skip').click(); await p.waitForFunction(x => document.querySelector('.top-card')?.getAttribute('aria-label') !== x, n); }
    assert.ok(new Set(names).size >= 23 && art.size === new Set(names).size, `${art.size} drawings for ${new Set(names).size} women`);
  },
  async man() {
    const p = await open('man', 'hi'); await signUp(p, '9876501234', false, 'Ravi'); await shot(p, 'terms-hi'); await p.locator('.btn.main').click();
    await p.waitForSelector('.card.top-card'); await p.waitForTimeout(500); await shot(p, 'find-hi');
    await p.goto(BASE + '/wallet'); await p.locator('.packs .btn').first().click(); await p.locator('.flow .btn.main').click(); await p.waitForSelector('h1 .pos'); assert.equal((await money(p)).balance, 150);
    await p.goto(BASE + '/find'); await p.waitForSelector('.card.top-card'); await p.locator('.acts .btn.main').click(); await p.waitForSelector('.sheet[open]'); await p.waitForTimeout(400); await shot(p, 'ask-hi');
    await p.locator('.sheet .btn.main').click(); await p.waitForURL(/chat/); await p.waitForSelector('.said'); await p.waitForTimeout(700); await shot(p, 'yes-hi'); await p.waitForSelector('.said', { state: 'detached' }); await p.waitForSelector('.time'); await p.waitForSelector('.m:not(.mine)'); 
    await p.locator('.comp textarea').fill('नमस्ते! मेरा नंबर 9876501234 है'); await p.keyboard.press('Enter'); await p.waitForSelector('.note.warn');
    await p.locator('.comp textarea').fill('send nudes'); await p.keyboard.press('Enter'); await p.waitForSelector('.toast.bad'); assert.equal(await p.locator('.m.mine').count(), 1);
    await p.locator('.tools .btn').first().click(); await p.locator('.sheet[open] .btn.main').click(); await p.waitForSelector('.note.rose'); await p.waitForTimeout(2500); await shot(p, 'chat-hi');
    await p.locator('.chead .btn.soft').click(); await p.locator('.sheet[open] .btn.danger').click(); await p.waitForSelector('.receipt'); await shot(p, 'receipt-hi');
    const m = await money(p); assert.deepEqual([m.balance, m.held], [90, 0]);
    await p.goto(BASE + '/wallet'); await p.waitForSelector('.list'); await p.screenshot({ path: 'shots/wallet-hi.png', fullPage: true });
  },
  async host() {
    const h = await open('host', 'ta'), a = await open('admin', 'en', 1280, 860); await signUp(h, '9123456780', true, 'Selvi'); await h.locator('.btn.main').click();
    await h.locator('textarea').fill('இரவில் இளையராஜா, காலையில் காபி.'); await h.locator('.step').nth(0).locator('.btn.main').click();
    await h.waitForSelector('.step.ok'); await h.locator('.step').nth(1).locator('.btn.main').click(); await h.waitForFunction(() => document.querySelectorAll('.step.ok').length === 2);
    await h.locator('.step').nth(2).locator('.btn').click(); await h.waitForSelector('video'); await h.waitForTimeout(1200); await h.locator('.step').nth(2).locator('.btn.main').click(); await h.waitForSelector('img.cam'); await h.locator('.step').nth(2).locator('.btn.main').click(); await h.waitForFunction(() => document.querySelectorAll('.step.ok').length === 3);
    await h.locator('.step').nth(3).locator('.chip').nth(2).click(); await h.locator('.step').nth(4).locator('input').nth(0).fill('123456789012'); await h.locator('.step').nth(4).locator('input').nth(1).fill('SBIN0001234'); await h.locator('.step').nth(4).locator('.btn.main').click(); await h.waitForFunction(() => document.querySelectorAll('.step.ok').length === 5); await h.screenshot({ path: 'shots/apply-ta.png', fullPage: true });
    await h.locator('.step input[type=checkbox]').check(); await h.locator('.step').last().locator('.btn.main').click(); await h.waitForSelector('.empty');
    await demo(a, 'As the operator'); await a.getByRole('tab', { name: 'Hosts' }).click(); await btn(a, 'Review').first().click(); assert.ok(await btn(a, 'Approve').isDisabled()); await btn(a, 'Pass').nth(0).click(); await btn(a, 'Pass').nth(1).click(); await a.waitForTimeout(500); await shot(a, 'admin-review'); await btn(a, 'Approve').click();
    await h.waitForSelector('.switch'); await h.locator('.switch').click(); await h.waitForSelector('.switch[aria-checked=true]'); await shot(h, 'host-on-ta');
    for (const t of ['Overview', 'Money', 'Settings', 'Log', 'Safety']) { await a.keyboard.press('Escape'); await a.getByRole('tab', { name: t }).click(); await a.waitForTimeout(700); await shot(a, 'admin-' + t); }
  },
  async voice() {
    const m = await open('caller'), h = await open('callee'); await Promise.all([demo(m, 'As a man'), demo(h, 'As a host')]); await h.waitForSelector('.switch'); if (await h.locator('.switch').getAttribute('aria-checked') === 'false') await h.locator('.switch').click(); await h.waitForSelector('.switch[aria-checked=true]');
    await m.waitForSelector('.card.top-card'); await m.setViewportSize({ width: 1280, height: 860 }); await m.waitForTimeout(500); await shot(m, 'find-desk'); await m.setViewportSize({ width: 390, height: 844 }); await m.locator('.more').click(); await m.waitForTimeout(400); await shot(m, 'about'); await m.keyboard.press('Escape'); await m.reload(); await m.waitForSelector('.card.top-card');
    await reach(m, 'Anjali');
    await m.mouse.move(120, 330); await m.mouse.down(); await m.mouse.move(290, 335, { steps: 8 }); const st = await m.locator('.top-card .stamp.yes').boundingBox(); assert.ok(st && st.width < 300 && st.height < 120, 'swipe label covers the screen'); await shot(m, 'swipe'); await m.mouse.up(); await btn(m, /Priority chat/).click(); await m.waitForTimeout(300); await shot(m, 'ask-en'); await btn(m, /Record a voice/).click(); await m.waitForTimeout(1500); await btn(m, /^Stop/).click(); await m.waitForSelector('.sheet audio'); await m.getByLabel(/Say hello/).fill('Hi Anjali, do you like Lata?'); await btn(m, /Send request/).click();
    await h.waitForSelector('.req.pri'); assert.ok(await h.locator('.req audio').evaluate((x: HTMLAudioElement) => fetch(x.src).then(r => r.ok))); await shot(h, 'host-request'); await btn(h, 'Decline').click(); await m.waitForSelector('.toast >> text=tokens are back'); assert.equal((await money(m)).balance, 700);
    await m.locator('.acts .btn.main').waitFor(); await m.reload(); await m.waitForSelector('.card.top-card'); await reach(m, 'Anjali');
    await m.locator('.acts .btn.main').click(); await btn(m, /Private voice/).click(); await btn(m, /Send request/).click(); await h.waitForSelector('.req'); await btn(h, 'Accept').click();
    await Promise.all([m, h].map(async p => { await p.waitForURL(/chat/); await btn(p, 'Join with microphone').click(); })); await Promise.all([m, h].map(p => p.locator('text=Connected').waitFor())); await shot(m, 'voice');
    await h.reload(); await btn(h, 'Join with microphone').click(); await Promise.all([m, h].map(p => p.locator('text=Connected').waitFor()));
    await h.locator('.vbtns .end').click(); await h.locator('.sheet[open] .btn.danger').click(); await m.waitForSelector('.receipt'); await shot(m, 'voice-end'); const x = await money(m); assert.equal(x.held, 0); assert.equal(x.balance, 700 - Math.ceil(500 / 30)); await h.goto(BASE + '/earnings'); await h.waitForSelector('.list'); await shot(h, 'earnings');
  },
};
let bad = 0;
await Promise.all(Object.entries(runs).filter(([k]) => !only || only === k).map(async ([k, f]) => { const t = Date.now(); try { await f(); console.log('ok  ', k, `${((Date.now() - t) / 1000).toFixed(1)}s`); } catch (e: any) { bad++; console.log('FAIL', k, e.message.slice(0, 500), e.stack?.match(/e2e\.ts:\d+/)?.[0]); for (const [i, p] of b.contexts().flatMap(c => c.pages()).entries()) if (only) await p.screenshot({ path: `shots/fail-${k}-${i}.png` }).catch(() => {}); } }));
console.log(errors.length ? 'page errors:\n' + [...new Set(errors)].join('\n') : 'no page errors'); await b.close(); process.exit(bad || errors.length ? 1 : 0);
