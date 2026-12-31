import { z } from 'zod';
import { open } from './crypto.ts';
import { audit, db, Err, settings } from './db.ts';
import * as D from './domain.ts';
import * as F from './files.ts';
import { route } from './http.ts';
import { hub } from './hub.ts';
import * as L from './ledger.ts';
import * as P from './payments.ts';
import { payments } from './providers.ts';

const none = null;
route('GET', '/api/admin/overview', 'admin', none, async () => {
  const [m] = await db.query(`select
    (select count(*)::int from requests where extends_session is null and status<>'pending') as asked,
    (select count(*)::int from requests where extends_session is null and status in('accepted','declined')) as answered,
    (select count(*)::int from requests where extends_session is null and status='accepted') as accepted,
    (select coalesce(percentile_cont(0.5) within group(order by extract(epoch from answered_at-created_at)),0)::int from requests where extends_session is null and status in('accepted','declined')) as median_reply,
    (select count(*)::int from sessions where status='ended') as sessions,
    (select count(distinct session_id)::int from reports where session_id is not null and category<>'refund') as unsafe,
    (select coalesce(sum(charged),0)::int from sessions) as tokens_spent,
    (select count(*)::int from payouts where status='processing' and created_at<now()-interval '2 days') as late,
    (select count(*)::int from payouts) as payouts`);
  const spend = await db.query(`select user_id, sum(paise)::int as p, count(*)::int as n, min(paid_at) as first, bool_or(paid_at<=(select min(o2.paid_at) from orders o2 where o2.user_id=orders.user_id)+interval '14 days' and paid_at>(select min(o2.paid_at) from orders o2 where o2.user_id=orders.user_id)) as again from orders where status='paid' group by user_id order by p desc`);
  const total = spend.reduce((a, s) => a + s.p, 0), top = spend.slice(0, Math.max(1, Math.ceil(spend.length * 0.05))).reduce((a, s) => a + s.p, 0);
  const cohorts = await db.query(`select to_char(date_trunc('week',u.created_at),'DD Mon') as week, min(u.created_at) as o, count(distinct u.id)::int as joined, count(distinct o.user_id)::int as buyers, coalesce(sum(o.paise),0)::int/100 as rupees from users u left join orders o on o.user_id=u.id and o.status='paid' where u.role='user' and u.status<>'new' group by 1 order by o desc limit 8`);
  const tags = await db.query(`select t.tag, count(*)::int as n from sessions s join hosts h on h.user_id=s.host_id, jsonb_array_elements_text(h.tags) as t(tag) where s.charged>0 group by 1 order by 2 desc limit 8`);
  const [act] = await db.query(`select count(*)::int as old, count(*) filter(where exists(select 1 from sessions s where s.host_id=h.user_id and s.created_at>now()-interval '7 days'))::int as active from hosts h where verified_at<now()-interval '30 days'`);
  const [q] = await db.query(`select (select count(*)::int from hosts where status='submitted' or recheck_pending) as hosts, (select count(*)::int from reports where status='open') as reports, (select count(*)::int from reports where status='open' and due_at<now()) as overdue, (select count(*)::int from users where status='waitlist') as waitlist`);
  const pct = (a: number, b: number) => b ? Math.round(a / b * 1000) / 10 : null;
  return { queue: q, online: (await D.onlineHosts()).length, medianReply: m.median_reply, revenue: total / 100, sessions: m.sessions, cohorts, tags,
    pilot: [
      { name: 'Requests answered within 10 minutes', value: pct(m.answered, m.asked), target: 80, dir: 'min' },
      { name: 'Requests accepted', value: pct(m.accepted, m.asked), target: 60, dir: 'min' },
      { name: 'Buyers who buy again within 14 days', value: pct(spend.filter(s => s.again).length, spend.length), target: 25, dir: 'min' },
      { name: 'Hosts still active after 30 days', value: pct(act.active, act.old), target: 60, dir: 'min' },
      { name: 'Payouts sent within 2 days', value: m.payouts ? pct(m.payouts - m.late, m.payouts) : null, target: 100, dir: 'min' },
      { name: 'Sessions with a safety report', value: pct(m.unsafe, m.sessions), target: 2, dir: 'max' },
      { name: 'Revenue from the top 5% of spenders', value: pct(top, total), target: 40, dir: 'max' },
    ] };
});

// ---------- hosts ----------
route('GET', '/api/admin/hosts', 'admin', none, async c => (await db.query(`select h.*, u.alias, u.status as ustatus, u.demo, u.created_at from hosts h join users u on u.id=h.user_id order by (h.status='submitted' or h.recheck_pending) desc, u.created_at desc limit 200`)).map(h => ({
  id: h.user_id, alias: h.alias ?? '(deleted)', status: h.status, account: h.ustatus, demo: h.demo, bio: h.bio, tags: h.tags, langs: h.langs, slot: h.call_slot, note: h.note, bankLast4: h.bank_last4, verifiedAt: h.verified_at, recheckDue: h.recheck_due, recheckPending: h.recheck_pending,
  checks: { id: h.chk_id, selfie: h.chk_selfie, call: h.chk_call, bank: h.chk_bank }, photo: F.link(h.photo_id, c.user.id), photoPending: F.link(h.photo_pending, c.user.id), selfie: F.link(h.selfie_id, c.user.id) })));
/** A reviewer records the two human checks. ID and bank results come only from the provider. */
route('POST', '/api/admin/hosts/:id/check', 'admin', z.object({ check: z.enum(['selfie', 'call']), pass: z.boolean() }), async c => {
  const col = c.body.check === 'selfie' ? 'chk_selfie' : 'chk_call';
  await db.query(`update hosts set ${col}=$2 where user_id=$1 and status='submitted'`, [c.params[0], c.body.pass ? 'passed' : 'failed']);
  await audit(db, c.user.id, `host.${c.body.check}.${c.body.pass ? 'pass' : 'fail'}`, c.params[0]);
});
route('POST', '/api/admin/hosts/:id/decide', 'admin', z.object({ action: z.enum(['approve', 'reject', 'recheck_ok', 'recheck_fail', 'suspend', 'restore']), note: z.string().max(300).optional() }), async c => {
  const [h] = await db.query('select * from hosts where user_id=$1', [c.params[0]]); if (!h) throw new Err('not_found', 404);
  const a = c.body.action, all = [h.chk_id, h.chk_selfie, h.chk_call, h.chk_bank].every(x => x === 'passed');
  const swap = async () => { if (h.photo_pending) { await db.query('update hosts set photo_id=photo_pending, photo_pending=null where user_id=$1', [h.user_id]); if (h.photo_id) await F.deleteFile(h.photo_id); } };
  if (a === 'approve') {
    if (h.status !== 'submitted' || !all || !h.contract_at) throw new Err('checks_left');
    await swap(); await db.query(`update hosts set status='approved', verified_at=now(), recheck_due=now()+interval '90 days', note=null where user_id=$1`, [h.user_id]);
  } else if (a === 'reject') { if (h.status !== 'submitted') throw new Err('forbidden'); await db.query(`update hosts set status='rejected', chk_selfie='none', note=$2 where user_id=$1`, [h.user_id, c.body.note ?? null]); }
  else if (a === 'recheck_ok') { if (!h.recheck_pending) throw new Err('forbidden'); await swap(); await db.query(`update hosts set recheck_pending=false, recheck_due=now()+interval '90 days' where user_id=$1`, [h.user_id]); }
  else if (a === 'recheck_fail') { await db.query(`update hosts set recheck_pending=false, photo_pending=null, recheck_due=now(), available=false, note=$2 where user_id=$1`, [h.user_id, c.body.note ?? null]); if (h.photo_pending) await F.deleteFile(h.photo_pending); }
  else if (a === 'suspend') { await D.setAvailable(h.user_id, false); await db.query(`update hosts set status='suspended', note=$2 where user_id=$1`, [h.user_id, c.body.note ?? null]); }
  else { if (h.status !== 'suspended' || !all) throw new Err('checks_left'); await db.query(`update hosts set status='approved' where user_id=$1`, [h.user_id]); }
  await audit(db, c.user.id, 'host.' + a, h.user_id, c.body.note); hub.send(h.user_id, { t: 'me' }); await D.countChanged();
});

// ---------- safety ----------
route('GET', '/api/admin/reports', 'admin', none, async () => (await db.query(`select r.*, a.alias as by_alias, s.alias as sub_alias, s.status as sub_status, s.role as sub_role, x.charged, x.refunded from reports r left join users a on a.id=r.reporter_id left join users s on s.id=r.subject_id left join sessions x on x.id=r.session_id order by (r.status='open') desc, r.sev, r.due_at limit 200`)).map(r => ({
  id: r.id, category: r.category, sev: r.sev, status: r.status, outcome: r.outcome, dueAt: r.due_at, at: r.created_at, sessionId: r.session_id, by: r.reporter_id ? r.by_alias ?? '(deleted)' : 'Automatic', subject: r.sub_alias ?? '(deleted)', subjectRole: r.sub_role, subjectStatus: r.sub_status, details: r.details_enc ? open(r.details_enc) : '', charged: r.charged, refunded: r.refunded })));
/** Staff can open a chat only through a report, and each look is logged. */
route('GET', '/api/admin/reports/:id/chat', 'admin', none, async c => {
  const [r] = await db.query('select * from reports where id=$1', [c.params[0]]); if (!r?.session_id) throw new Err('not_found', 404);
  await audit(db, c.user.id, 'chat.read', r.session_id, 'report ' + r.id);
  const [s] = await db.query('select s.host_id, h.alias as ha, u.alias as ua from sessions s join users h on h.id=s.host_id join users u on u.id=s.user_id where s.id=$1', [r.session_id]);
  return (await D.readMessages(db, r.session_id)).map(m => ({ ...m, who: m.from === s.host_id ? `${s.ha} (host)` : s.ua }));
});
route('POST', '/api/admin/reports/:id/resolve', 'admin', z.object({ action: z.enum(['dismiss', 'warn', 'remove', 'refund']), note: z.string().max(500).optional() }), async c => {
  await db.tx(async (q, after) => {
    const [r] = await q.query('select * from reports where id=$1 for update', [c.params[0]]);
    if (!r || r.status !== 'open') throw new Err('not_found', 404);
    const a = c.body.action;
    if (a === 'remove' && r.subject_id) await D.freeze(q, after, r.subject_id, 'removed');
    if (a === 'refund') await refundSession(q, after, r.session_id);
    await q.query(`update reports set status='closed', closed_at=now(), outcome=$2 where id=$1`, [r.id, a + (c.body.note ? ': ' + c.body.note : '')]);
    if (a !== 'remove' && r.subject_id) {
      // Unfreeze only when no other severe report is still open against this person.
      const others = await q.query(`select 1 from reports where subject_id=$1 and status='open' and sev=1`, [r.subject_id]);
      if (!others.length) await q.query(`update users set status=coalesce(prev_status,'active') where id=$1 and status='frozen'`, [r.subject_id]);
      after(() => hub.send(r.subject_id, { t: 'me', warn: a === 'warn' }));
    }
    await audit(q, c.user.id, 'report.' + a, r.id, c.body.note);
  });
});
async function refundSession(q: any, after: any, sid: string | null) {
  if (!sid) throw new Err('nothing_to_refund');
  const [s] = await q.query('select * from sessions where id=$1 for update', [sid]);
  if (!s?.charged || s.refunded) throw new Err('nothing_to_refund');
  await L.refundSession(q, s.user_id, s.charged, sid); await q.query('update sessions set refunded=true where id=$1', [sid]);
  after(() => hub.send(s.user_id, { t: 'balance' }));
}

// ---------- money ----------
route('GET', '/api/admin/money', 'admin', none, async c => {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(c.query.get('day') ?? '') ? c.query.get('day')! : new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const ours = await db.query(`select id, provider_ref, paise from orders where status in('paid','refunded') and (paid_at at time zone 'Asia/Kolkata')::date=$1::date`, [day]);
  const theirs = await payments.collected(day), sum = (r: any[]) => r.reduce((a, x) => a + x.paise, 0) / 100;
  const o = new Set(ours.map(x => x.provider_ref)), t = new Set(theirs.map(x => x.ref));
  const acc = await db.query(`select account, unit, sum(amount)::float8 as n from ledger_entry where account like 'sys:%' group by 1,2 order by 1`);
  const [bad] = await db.query('select count(*)::int as n from (select tx_id, unit from ledger_entry group by 1,2 having sum(amount)<>0) x');
  return { day, match: { ledger: sum(ours), gateway: sum(theirs), missing: [...theirs.filter(x => !o.has(x.ref)).map(x => ({ ref: x.ref, side: 'Gateway only', rupees: x.paise / 100 })), ...ours.filter(x => !t.has(x.provider_ref)).map(x => ({ ref: x.provider_ref, side: 'Ledger only', rupees: x.paise / 100 }))] },
    accounts: acc.map(a => ({ account: a.account, unit: a.unit, n: a.unit === 'INR' ? a.n / 100 : a.n })), unbalanced: bad.n,
    orders: await db.query(`select o.id,o.tokens,o.status,o.refunded_tokens,o.created_at,u.alias from orders o join users u on u.id=o.user_id order by o.created_at desc limit 50`),
    payouts: await db.query(`select p.*, u.alias from payouts p join users u on u.id=p.host_id order by (p.status='processing') desc, p.created_at desc limit 50`), settings: await settings() };
});
route('POST', '/api/admin/orders/:id/refund', 'admin', none, c => P.refund(c.user.id, c.params[0]));
route('POST', '/api/admin/payouts/run', 'admin', none, async c => { const s = await settings(); if (s.guarantee_on) await P.topUps(s.guarantee_rate); return P.runPayouts(c.user.id); });
route('POST', '/api/admin/payouts/:id/paid', 'admin', none, async c => { await P.markPaid(c.user.id, c.params[0]); });

// ---------- settings ----------
route('GET', '/api/admin/settings', 'admin', none, async () => ({ ...(await settings()), waiting: (await db.query(`select count(*)::int as n from users where status='waitlist'`))[0].n }));
route('POST', '/api/admin/settings', 'admin', z.object({ hours_on: z.boolean(), open_from: z.number().int().min(0).max(23), open_to: z.number().int().min(1).max(24), waitlist_on: z.boolean(), guarantee_on: z.boolean(), guarantee_rate: z.number().int().min(0).max(500) }), async c => {
  if (c.body.open_to <= c.body.open_from) throw new Err('bad_input');
  for (const [k, v] of Object.entries(c.body)) await db.query('insert into settings(key,value) values($1,$2::jsonb) on conflict(key) do update set value=$2::jsonb', [k, JSON.stringify(v)]);
  await audit(db, c.user.id, 'settings', null, JSON.stringify(c.body)); await D.countChanged();
});
route('POST', '/api/admin/waitlist', 'admin', z.object({ n: z.number().int().min(1).max(500) }), async c => {
  const r = await db.query(`update users set status='active' where id in(select id from users where status='waitlist' order by created_at limit $1) returning id`, [c.body.n]);
  await audit(db, c.user.id, 'waitlist.admit', null, String(r.length)); r.forEach(x => hub.send(x.id, { t: 'me' })); return { admitted: r.length };
});
route('GET', '/api/admin/audit', 'admin', none, async () => db.query(`select a.id::int as id, a.action, a.target, a.detail, a.created_at, coalesce(u.alias, case when a.actor is null then 'System' else '(deleted)' end) as who, t.alias as target_alias from audit a left join users u on u.id=a.actor left join users t on t.id=a.target order by a.id desc limit 200`));
