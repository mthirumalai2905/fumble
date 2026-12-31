import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../server/moderation.ts';
import { db, initDb } from '../server/db.ts';
import * as D from '../server/domain.ts';
import * as L from '../server/ledger.ts';
import { hub } from '../server/hub.ts';
import { id, open, seal } from '../server/crypto.ts';
import { liveBlockers } from '../server/config.ts';
before(async () => { await initDb(true); });
after(() => db.close());
const mk = async (host: boolean) => {
  const u = id(); await db.query(`insert into users(id,role,alias,status,adult) values($1,$2,'X','active',true)`, [u, host ? 'host' : 'user']);
  if (host) { await db.query(`insert into hosts(user_id,status,available,recheck_due) values($1,'approved',true,now()+interval '9 days')`, [u]); hub.setVirtual(u, () => {}); } else await db.tx(q => L.purchase(q, u, 500, id()));
  return u;
};
async function chat() { const u = await mk(false), h = await mk(true), r = await D.createRequest(u, { hostId: h, kind: 'standard' }), { sessionId: s } = await D.acceptRequest(h, r.id); await D.join(u, s); await D.join(h, s); return { u, h, s }; }
const status = async (u: string) => (await db.query('select status from users where id=$1', [u]))[0].status;

test('contact details are flagged in three scripts', () => {
  for (const s of ['call me 98765 43210', 'नंबर ९८७६५४३२१०', 'rahul@okaxis', 'whatsapp pe aao', 'व्हाट्सएप पर आओ', 'வாட்ஸ்அப் வாங்க', 'https://x.co']) assert.equal(check(s).flag, 'contact', s);
  for (const s of ['aaj 100 runs banaye', 'meri train 12952 hai', 'நல்லா இருக்கேன்', 'instant noodles', 'I scored 98 in 2024']) assert.equal(check(s).flag, undefined, s);
});
test('sexual text is blocked without hitting ordinary words', () => {
  for (const s of ['send nudes', 'सेक्स करोगी', 'செக்ஸ் பேசலாம்']) assert.equal(check(s).block, 'sexual', s);
  for (const s of ['Essex county', 'main Sussex gaya', 'kal chutti hai', 'छुट्टी है', 'sunni mosque', 'चूतड़']) assert.equal(check(s).block, undefined, s);
});
test('claims of being under 18 are caught', () => {
  assert.ok(check('i am 16').minor); assert.ok(check('meri umar 17 hai').minor); assert.ok(!check('i am 18').minor); assert.ok(!check('i am 15 min away').minor);
});
test('blocked message is not delivered; three raise a report', async () => {
  const { u, s } = await chat(); for (let i = 0; i < 3; i++) await assert.rejects(D.sendMessage(u, s, 'send nudes', id()));
  assert.equal((await D.readMessages(db, s)).length, 0); assert.equal((await db.query('select 1 from reports where subject_id=$1', [u])).length, 1);
});
test('a minor report freezes at once and ends the session', async () => {
  const { u, h, s } = await chat(); const r = await D.report(h, null, 'minor', s); assert.equal(r.hours, 1); assert.equal(await status(u), 'frozen');
  assert.equal((await db.query('select status from sessions where id=$1', [s]))[0].status, 'ended'); assert.equal(await L.balance(db, `u:${u}:held`), 0);
});
test('outsiders cannot read, write or report into a session', async () => {
  const { s } = await chat(), x = await mk(false); await assert.rejects(D.party(db, s, x)); await assert.rejects(D.sendMessage(x, s, 'hi', id())); await assert.rejects(D.report(x, null, 'harassment', s));
});
test('blocking ends the chat and hides both ways', async () => {
  const { u, h, s } = await chat(); await D.block(h, u); assert.equal((await db.query('select status from sessions where id=$1', [s]))[0].status, 'ended');
  await assert.rejects(D.createRequest(u, { hostId: h, kind: 'standard' }), (e: any) => e.code === 'host_offline');
});
test('messages are encrypted at rest', async () => {
  const { u, s } = await chat(); await D.sendMessage(u, s, 'secret words', id()); const [m] = await db.query('select body_enc from messages where session_id=$1', [s]); assert.ok(!m.body_enc.includes('secret')); assert.equal(open(m.body_enc), 'secret words'); assert.notEqual(seal('a'), seal('a'));
});
test('retention erases old chats but keeps reported ones', async () => {
  const a = await chat(), b = await chat(); for (const c of [a, b]) { await D.sendMessage(c.u, c.s, 'hi', id()); await D.leave(c.u, c.s); }
  await D.report(b.h, null, 'harassment', b.s); await db.query(`update sessions set ended_at=now()-interval '91 days'`); await D.retention();
  assert.equal((await D.readMessages(db, a.s)).length, 0); assert.equal((await D.readMessages(db, b.s)).length, 1);
});
test('account deletion erases identity and keeps host pay', async () => {
  const { u, h, s } = await chat(); await D.sendMessage(h, s, 'hi', id()); await D.leave(u, s); await D.deleteAccount(h);
  const [x] = await db.query('select * from users where id=$1', [h]); assert.deepEqual([x.status, x.alias, x.phone_enc], ['deleted', null, null]); assert.equal(await L.balance(db, `h:${h}:earn`), 2100);
});
test('overdue re-check takes a host offline', async () => {
  const h = await mk(true); await db.query(`update hosts set recheck_due=now()-interval '1 day' where user_id=$1`, [h]); assert.ok(!(await D.onlineHosts()).some(x => x.user_id === h)); await assert.rejects(D.setAvailable(h, true));
});
test('live mode lists what is missing', () => { assert.ok(liveBlockers({ payments: false, sms: false, kyc: false }).length >= 6); });
