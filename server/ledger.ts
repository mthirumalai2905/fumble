import { id } from './crypto.ts';
import { split } from '../shared/pricing.ts';
import { Err, IST_DAY, type Q } from './db.ts';

/*  Double-entry ledger. Token (TOK) and rupee (INR, in paise) entries each add up to zero in every transaction.
    u:<id>:tok   tokens he can spend        u:<id>:held  tokens waiting on an answer or a running session
    h:<id>:earn  rupees she has earned      h:<id>:payout  rupees on the way to her bank
    sys:deferred money received for unspent tokens   sys:gst  sys:revenue
    sys:issued / sys:spent  token counterparts       sys:external  the outside world (gateway, bank)  */
type Entry = [account: string, unit: 'TOK' | 'INR', amount: number];

export async function post(q: Q, kind: string, ref: string, idem: string, entries: Entry[], note?: string): Promise<boolean> {
  entries = entries.filter(e => e[2] !== 0);
  for (const u of ['TOK', 'INR']) {
    const sum = entries.filter(e => e[1] === u).reduce((a, e) => a + e[2], 0);
    if (sum !== 0) throw new Error(`unbalanced ${u} in ${kind}: ${sum}`);
  }
  if (entries.some(e => !Number.isSafeInteger(e[2]))) throw new Error('ledger amounts must be whole numbers');
  const [t] = await q.query('insert into ledger_tx(id,kind,ref,idem,note) values($1,$2,$3,$4,$5) on conflict(idem) do nothing returning id', [id(), kind, ref, idem, note ?? null]);
  if (!t) return false;
  for (const [a, u, n] of entries) await q.query('insert into ledger_entry(tx_id,account,unit,amount) values($1,$2,$3,$4)', [t.id, a, u, n]);
  return true;
}

export async function balance(q: Q, account: string): Promise<number> {
  const [r] = await q.query('select coalesce(sum(amount),0)::int as n from ledger_entry where account=$1', [account]);
  return r.n;
}
export const tokens = (q: Q, u: string) => balance(q, `u:${u}:tok`);

/** Serialises all money movement for one person. */
export const lockUser = async (q: Q, u: string) => (await q.query('select * from users where id=$1 for update', [u]))[0];

export const effectiveLimit = (u: any): number =>
  u.pending_limit && u.pending_limit_at && new Date(u.pending_limit_at) <= new Date() ? u.pending_limit : u.daily_limit;

export async function spentToday(q: Q, u: string) {
  const [r] = await q.query(`select coalesce(-sum(e.amount),0)::int as n from ledger_entry e join ledger_tx t on t.id=e.tx_id
    where e.account=$1 and t.kind in('hold','release','gift','settle') and e.created_at>=${IST_DAY}`, [`u:${u}:tok`]);
  return Math.max(0, r.n as number);
}
export async function boughtToday(q: Q, u: string) {
  const [r] = await q.query(`select coalesce(sum(paise),0)::int as n from orders where user_id=$1 and status in('paid','refunded') and paid_at>=${IST_DAY}`, [u]);
  return (r.n as number) / 100;
}

export async function assertCanSpend(q: Q, u: string, n: number) {
  const user = await lockUser(q, u);
  if (user.status !== 'active') throw new Err('not_active', 403);
  if (user.break_until && new Date(user.break_until) > new Date()) throw new Err('on_break');
  if (await spentToday(q, u) + n > effectiveLimit(user)) throw new Err('daily_limit');
  if (await tokens(q, u) < n) throw new Err('low_balance');
}

export const hold = (q: Q, u: string, n: number, ref: string) =>
  post(q, 'hold', ref, `hold:${ref}`, [[`u:${u}:tok`, 'TOK', -n], [`u:${u}:held`, 'TOK', n]]);
export const release = (q: Q, u: string, n: number, ref: string) =>
  post(q, 'release', ref, `release:${ref}`, [[`u:${u}:held`, 'TOK', -n], [`u:${u}:tok`, 'TOK', n]]);

const income = (host: string, n: number): Entry[] => {
  if (!n) return [];
  const s = split(n);
  return [['sys:deferred', 'INR', -s.gross], ['sys:gst', 'INR', s.gst], [`h:${host}:earn`, 'INR', s.host], ['sys:revenue', 'INR', s.platform]];
};
/** Closes a session: `charged` is spent, anything else held goes straight back to him. */
export const settle = (q: Q, u: string, host: string, held: number, charged: number, sid: string) =>
  post(q, 'settle', sid, `settle:${sid}`, [
    [`u:${u}:held`, 'TOK', -held], [`u:${u}:tok`, 'TOK', held - charged], ['sys:spent', 'TOK', charged], ...income(host, charged)]);
export const gift = (q: Q, u: string, host: string, n: number, sid: string, key: string) =>
  post(q, 'gift', sid, `gift:${u}:${key}`, [[`u:${u}:tok`, 'TOK', -n], ['sys:spent', 'TOK', n], ...income(host, n)]);
export const purchase = (q: Q, u: string, n: number, orderId: string) =>
  post(q, 'purchase', orderId, `purchase:${orderId}`, [['sys:issued', 'TOK', -n], [`u:${u}:tok`, 'TOK', n], ['sys:external', 'INR', -n * 100], ['sys:deferred', 'INR', n * 100]]);
export const refundOrder = (q: Q, u: string, n: number, orderId: string) =>
  post(q, 'refund_order', orderId, `refund_order:${orderId}`, [[`u:${u}:tok`, 'TOK', -n], ['sys:issued', 'TOK', n], ['sys:deferred', 'INR', -n * 100], ['sys:external', 'INR', n * 100]]);
/** Dispute refund. The host keeps her pay; the platform carries the cost. */
export const refundSession = (q: Q, u: string, n: number, sid: string) =>
  post(q, 'refund_session', sid, `refund_session:${sid}`, [['sys:spent', 'TOK', -n], [`u:${u}:tok`, 'TOK', n], ['sys:revenue', 'INR', -n * 100], ['sys:deferred', 'INR', n * 100]]);
