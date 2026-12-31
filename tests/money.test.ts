import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { db, initDb } from '../server/db.ts';
import * as D from '../server/domain.ts';
import * as L from '../server/ledger.ts';
import * as P from '../server/payments.ts';
import { sandboxBankPays } from '../server/providers.ts';
import { hub } from '../server/hub.ts';
import { hostPay, split } from '../shared/pricing.ts';
import { id } from '../server/crypto.ts';

before(async () => { await initDb(true); });
after(() => db.close());
async function man(tokens = 1000, limit = 5000) {
  const u = id(); await db.query(`insert into users(id,alias,status,adult,daily_limit) values($1,'M','active',true,$2)`, [u, limit]);
  if (tokens) await db.tx(q => L.purchase(q, u, tokens, id())); return u;
}
async function woman() {
  const u = id(); await db.query(`insert into users(id,role,alias,status,adult) values($1,'host','W','active',true)`, [u]);
  await db.query(`insert into hosts(user_id,status,available,recheck_due,bank_ref,bank_last4,tags,langs) values($1,'approved',true,now()+interval '9 days','b','1111','["music"]','["hi"]')`, [u]);
  hub.setVirtual(u, () => {}); return u;
}
const bal = (u: string) => L.tokens(db, u), held = (u: string) => L.balance(db, `u:${u}:held`), earn = async (h: string) => await L.balance(db, `h:${h}:earn`) / 100;
async function talk(u: string, h: string, kind: any = 'standard', speak = true) {
  const r = await D.createRequest(u, { hostId: h, kind }); const { sessionId } = await D.acceptRequest(h, r.id);
  await D.join(u, sessionId); await D.join(h, sessionId); if (speak) await D.sendMessage(h, sessionId, 'namaste', id()); return sessionId;
}
const rejects = (p: Promise<any>, code: string) => assert.rejects(p, (e: any) => { assert.equal(e.code, code); return true; });

test('host pay matches the PRD and every split adds up', () => {
  assert.deepEqual([500, 75, 50, 10].map(hostPay), [212, 32, 21, 4]);
  for (let n = 1; n <= 1500; n++) { const s = split(n); assert.equal(s.gst + s.host + s.platform, s.gross); assert.ok(s.platform >= 0, String(n)); }
});
test('decline, cancel and timeout return every token', async () => {
  const u = await man(200), h = await woman();
  let r = await D.createRequest(u, { hostId: h, kind: 'standard' }); assert.deepEqual([await bal(u), await held(u)], [150, 50]);
  await D.declineRequest(h, r.id); assert.deepEqual([await bal(u), await held(u)], [200, 0]);
  await rejects(D.declineRequest(h, r.id), 'request_gone');
  r = await D.createRequest(u, { hostId: h, kind: 'priority' }); await D.cancelRequest(u, r.id); assert.equal(await bal(u), 200);
  r = await D.createRequest(u, { hostId: h, kind: 'standard' }); await db.query(`update requests set expires_at=now()-interval '1 second' where id=$1`, [r.id]);
  await rejects(D.acceptRequest(h, r.id), 'request_gone'); await D.tick(); assert.deepEqual([await bal(u), await held(u)], [200, 0]);
});
test('a full session charges once and pays the host', async () => {
  const u = await man(200), h = await woman(), s = await talk(u, h);
  await D.leave(u, s); await D.leave(u, s); assert.deepEqual([await bal(u), await held(u), await earn(h)], [150, 0, 21]);
});
test('she accepts but never replies: no charge', async () => {
  const u = await man(200), h = await woman(), s = await talk(u, h, 'standard', false);
  await db.query(`update sessions set ends_at=now() where id=$1`, [s]); await D.tick(); assert.deepEqual([await bal(u), await earn(h)], [200, 0]);
});
test('no-show before both people join: no charge', async () => {
  const u = await man(600), h = await woman(), r = await D.createRequest(u, { hostId: h, kind: 'voice' }), a = await D.acceptRequest(h, r.id);
  await db.query(`update sessions set connect_by=now() where id=$1`, [a.sessionId]); await D.tick(); assert.deepEqual([await bal(u), await held(u)], [600, 0]);
});
test('host leaves early: charged by the minute, she keeps what she earned', async () => {
  const u = await man(200), h = await woman(), s = await talk(u, h);
  await db.query(`update sessions set started_at=now()-interval '5 minutes 50 seconds' where id=$1`, [s]); await D.leave(h, s);
  assert.deepEqual([await bal(u), await earn(h)], [180, hostPay(20)]);
});
test('extension adds time and price; unanswered extension is released', async () => {
  const u = await man(200), h = await woman(), s = await talk(u, h);
  await D.askExtend(u, s); assert.equal(await held(u), 100);
  const [r] = await db.query('select id from requests where extends_session=$1', [s]); await D.acceptRequest(h, r.id);
  const [x] = await db.query('select tokens,minutes, extract(epoch from ends_at-started_at)::int as len from sessions where id=$1', [s]); assert.deepEqual(x, { tokens: 100, minutes: 30, len: 1800 });
  await D.askExtend(u, s); assert.equal(await held(u), 150); await D.leave(u, s); assert.deepEqual([await bal(u), await held(u), await earn(h)], [100, 0, hostPay(100)]);
});
test('rose is idempotent and pays ₹4', async () => {
  const u = await man(200), h = await woman(), s = await talk(u, h), k = id();
  await D.sendRose(u, s, k); await D.sendRose(u, s, k); assert.deepEqual([await bal(u), await earn(h)], [140, 4]); await D.leave(u, s);
});
test('daily limit, break and balance are enforced', async () => {
  const h = await woman(), u = await man(1000, 60);
  const s = await talk(u, h); await rejects(D.askExtend(u, s), 'daily_limit'); await D.leave(u, s);
  await rejects(P.createOrder(u, 150), 'daily_limit');
  await rejects(D.createRequest(await man(20), { hostId: h, kind: 'standard' }), 'low_balance');
  const b = await man(); await db.query(`update users set break_until=now()+interval '1 day' where id=$1`, [b]); await rejects(D.createRequest(b, { hostId: h, kind: 'standard' }), 'on_break');
});
test('ten simultaneous requests cannot overspend', async () => {
  const u = await man(100), hs = await Promise.all(Array.from({ length: 10 }, woman));
  await Promise.allSettled(hs.map(h => D.createRequest(u, { hostId: h, kind: 'standard' }))); assert.deepEqual([await bal(u), await held(u)], [0, 100]);
});
test('accepting one request frees the others', async () => {
  const u = await man(300), a = await woman(), b = await woman(), r1 = await D.createRequest(u, { hostId: a, kind: 'standard' }); await D.createRequest(u, { hostId: b, kind: 'standard' });
  const s = await D.acceptRequest(a, r1.id); assert.deepEqual([await bal(u), await held(u)], [250, 50]); await D.leave(u, s.sessionId); assert.equal(await bal(u), 300);
});
test('payment webhook: repeats, forged signature and wrong amount', async () => {
  const u = await man(0), o = await P.createOrder(u, 300), w = await sandboxBankPays(o.id, 30000, true);
  await assert.rejects(P.handleWebhook(w.raw, { 'x-signature': 'f'.repeat(64) })); assert.equal(await bal(u), 0);
  await P.handleWebhook(w.raw, w.headers); await P.handleWebhook(w.raw, w.headers); assert.equal(await bal(u), 300);
  const o2 = await P.createOrder(u, 500), w2 = await sandboxBankPays(o2.id, 100, true); await P.handleWebhook(w2.raw, w2.headers); assert.equal(await bal(u), 300);
});
test('order refund returns only unspent tokens, once', async () => {
  const u = await man(0), h = await woman(), o = await P.createOrder(u, 150), w = await sandboxBankPays(o.id, 15000, true); await P.handleWebhook(w.raw, w.headers);
  const s = await talk(u, h); await D.leave(u, s); assert.deepEqual(await P.refund('x', o.id), { rupees: 100 }); assert.equal(await bal(u), 0); await rejects(P.refund('x', o.id), 'not_refundable');
});
test('payouts and guarantee top-up', async () => {
  const u = await man(200), h = await woman(), s = await talk(u, h); await D.leave(u, s);
  await db.query(`insert into online_time values($1,(now() at time zone 'Asia/Kolkata')::date-1,7200)`, [h]); await P.topUps(75); await P.topUps(75); assert.equal(await earn(h), 171);
  await P.runPayouts('x'); assert.equal(await earn(h), 0); const [p] = await db.query('select * from payouts where host_id=$1', [h]); assert.equal(p.rupees, 171);
  await P.markPaid('x', p.id); await P.markPaid('x', p.id); assert.equal(await L.balance(db, `h:${h}:payout`), 0);
});
test('ledger rows cannot be edited or deleted, and the books balance', async () => {
  await assert.rejects(db.query('update ledger_entry set amount=1')); await assert.rejects(db.query('delete from ledger_tx'));
  assert.equal((await db.query('select 1 from ledger_entry group by unit having sum(amount)<>0')).length, 0);
  assert.equal((await db.query('select tx_id from ledger_entry group by tx_id,unit having sum(amount)<>0')).length, 0);
});
