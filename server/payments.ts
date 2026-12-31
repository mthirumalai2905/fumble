import { PACKS } from '../shared/pricing.ts';
import { id } from './crypto.ts';
import { audit, db, Err } from './db.ts';
import { hub } from './hub.ts';
import * as L from './ledger.ts';
import { payments } from './providers.ts';

export async function createOrder(u: string, pack: number) {
  if (!PACKS.includes(pack)) throw new Err('bad_pack');
  const oid = id();
  await db.tx(async q => {
    const user = await L.lockUser(q, u);
    if (user.status !== 'active' || !user.adult) throw new Err('not_active', 403);
    if (user.break_until && new Date(user.break_until) > new Date()) throw new Err('on_break');
    if (await L.boughtToday(q, u) + pack > L.effectiveLimit(user)) throw new Err('daily_limit');
    await q.query('insert into orders(id,user_id,tokens,paise,provider) values($1,$2,$3,$4,$5)', [oid, u, pack, pack * 100, payments.name]);
  });
  return { id: oid, ...(await payments.createOrder({ id: oid, paise: pack * 100 })) };
}

/** Safe to call any number of times for the same payment. */
export async function handleWebhook(raw: string, headers: Record<string, any>) {
  const p = payments.parseWebhook(raw, headers);
  if (!p) throw new Err('bad_signature', 401);
  await db.tx(async (q, after) => {
    const [o] = await q.query('select * from orders where id=$1 for update', [p.orderId]);
    if (!o) { await audit(q, null, 'payment.unknown_order', p.orderId, p.ref); return; }
    if (o.status === 'paid' || o.status === 'refunded') return;
    if (!p.ok) { await q.query(`update orders set status='failed' where id=$1`, [o.id]); after(() => hub.send(o.user_id, { t: 'order', id: o.id })); return; }
    if (p.paise !== o.paise) { await audit(q, null, 'payment.amount_mismatch', o.id, `${p.paise} received, ${o.paise} expected`); return; }
    await L.purchase(q, o.user_id, o.tokens, o.id);
    await q.query(`update orders set status='paid', paid_at=now(), provider_ref=$2 where id=$1`, [o.id, p.ref]);
    after(() => { hub.send(o.user_id, { t: 'balance' }); hub.send(o.user_id, { t: 'order', id: o.id }); });
  });
}

/** Refunds the part of an order he has not spent yet. */
export async function refund(actor: string, oid: string) {
  const r = await db.tx(async (q, after) => {
    const [o] = await q.query('select * from orders where id=$1', [oid]);
    if (!o) throw new Err('not_found', 404);
    await L.lockUser(q, o.user_id);
    const [fresh] = await q.query('select status from orders where id=$1 for update', [oid]);
    if (fresh.status !== 'paid') throw new Err('not_refundable');
    const n = Math.min(o.tokens, await L.tokens(q, o.user_id));
    if (n <= 0) throw new Err('nothing_to_refund');
    await L.refundOrder(q, o.user_id, n, oid);
    await q.query(`update orders set status='refunded', refunded_tokens=$2 where id=$1`, [oid, n]);
    await audit(q, actor, 'order.refund', oid, `₹${n}`);
    after(() => hub.send(o.user_id, { t: 'balance' }));
    return { n, ref: o.provider_ref as string };
  });
  await payments.refund({ ref: r.ref, paise: r.n * 100 });
  return { rupees: r.n };
}

/** Pilot promise: at least ₹75 for each hour online, per finished day. */
export async function topUps(rate: number) {
  const days = await db.query(`select host_id, day::text as day, seconds from online_time where day<(now() at time zone 'Asia/Kolkata')::date and day>=(now() at time zone 'Asia/Kolkata')::date-14`);
  for (const d of days) await db.tx(async q => {
    await L.lockUser(q, d.host_id);
    const [e] = await q.query(`select coalesce(sum(e.amount),0)::int as n from ledger_entry e join ledger_tx t on t.id=e.tx_id where e.account=$1 and t.kind in('settle','gift') and (e.created_at at time zone 'Asia/Kolkata')::date=$2::date`, [`h:${d.host_id}:earn`, d.day]);
    const due = Math.round(rate * d.seconds / 3600) * 100 - e.n;
    if (due > 0) await L.post(q, 'guarantee', d.host_id, `guarantee:${d.host_id}:${d.day}`, [['sys:revenue', 'INR', -due], [`h:${d.host_id}:earn`, 'INR', due]], d.day);
  });
}
export async function runPayouts(actor: string) {
  const hosts = await db.query(`select user_id, bank_ref, bank_last4 from hosts where bank_ref is not null`);
  let count = 0, total = 0;
  for (const h of hosts) await db.tx(async q => {
    await L.lockUser(q, h.user_id);
    const paise = await L.balance(q, `h:${h.user_id}:earn`), rupees = Math.floor(paise / 100);
    if (rupees < 1) return;
    const pid = id();
    await L.post(q, 'payout', pid, `payout:${pid}`, [[`h:${h.user_id}:earn`, 'INR', -rupees * 100], [`h:${h.user_id}:payout`, 'INR', rupees * 100]]);
    await q.query('insert into payouts(id,host_id,rupees,bank_last4) values($1,$2,$3,$4)', [pid, h.user_id, rupees, h.bank_last4]);
    count++; total += rupees;
  });
  await audit(db, actor, 'payouts.run', null, `${count} hosts, ₹${total}`);
  return { count, total };
}
export const markPaid = (actor: string, pid: string) => db.tx(async (q, after) => {
  const [p] = await q.query('select * from payouts where id=$1 for update', [pid]);
  if (!p) throw new Err('not_found', 404);
  if (p.status === 'paid') return;
  await L.post(q, 'payout_paid', pid, `payout_paid:${pid}`, [[`h:${p.host_id}:payout`, 'INR', -p.rupees * 100], ['sys:external', 'INR', p.rupees * 100]]);
  await q.query(`update payouts set status='paid', paid_at=now() where id=$1`, [pid]);
  await audit(q, actor, 'payout.paid', pid, `₹${p.rupees}`);
  after(() => hub.send(p.host_id, { t: 'balance' }));
});
