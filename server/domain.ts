import { PRODUCTS, REPORTS, ROSE, hostPay, type Kind, type ReportCat } from '../shared/pricing.ts';
import { id, open, seal } from './crypto.ts';
import { audit, db, Err, isOpen, settings, type After, type Q } from './db.ts';
import { hub } from './hub.ts';
import * as L from './ledger.ts';
import { check, publicTextOk } from './moderation.ts';
import { deleteFile } from './files.ts';

const REQUEST_MS = 10 * 60e3, CONNECT_MS = 2 * 60e3, GONE_MS = 90e3;
const inMs = (ms: number) => new Date(Date.now() + ms);

export async function onlineHosts(q: Q = db): Promise<any[]> {
  const rows = await q.query(`select h.*, u.alias, u.demo from hosts h join users u on u.id=h.user_id
    where h.status='approved' and h.available and u.status='active' and h.recheck_due>now()`);
  return rows.filter(r => hub.online(r.user_id));
}
export async function countChanged() { hub.broadcast({ t: 'count', n: isOpen(await settings()) ? (await onlineHosts()).length : 0 }); }

// ---------- requests ----------
export async function createRequest(userId: string, r: { hostId: string; kind: Kind; intro?: string; voiceId?: string }) {
  if (!isOpen(await settings())) throw new Err('closed_now');
  if (r.intro) {
    const v = check(r.intro);
    if (v.block) throw new Err('blocked_text');
    if (v.flag) throw new Err('no_contact_info');
    if (v.minor) await report(null, userId, 'minor', null, 'Automatic: request intro mentions an age under 18');
  }
  return db.tx(async (q, after) => {
    const p = PRODUCTS[r.kind], rid = id();
    await L.assertCanSpend(q, userId, p.tokens);
    const [h] = await q.query(`select h.* from hosts h join users u on u.id=h.user_id where h.user_id=$1 and h.status='approved' and h.available and u.status='active' and h.recheck_due>now()`, [r.hostId]);
    if (!h || !hub.online(r.hostId)) throw new Err('host_offline');
    if (p.mode === 'voice' && !h.voice_ok) throw new Err('no_voice');
    if ((await q.query('select 1 from blocks where (by_id=$1 and who_id=$2) or (by_id=$2 and who_id=$1)', [userId, r.hostId])).length) throw new Err('host_offline');
    if ((await q.query(`select 1 from sessions where user_id=$1 and status<>'ended'`, [userId])).length) throw new Err('already_talking');
    if ((await q.query(`select 1 from sessions where host_id=$1 and status<>'ended'`, [r.hostId])).length) throw new Err('host_busy');
    const pend = await q.query(`select host_id from requests where user_id=$1 and status='pending'`, [userId]);
    if (pend.some(x => x.host_id === r.hostId)) throw new Err('already_asked');
    if (pend.length >= 3) throw new Err('too_many_requests');
    let voice: string | null = null;
    if (r.voiceId && r.kind === 'priority') {
      const [f] = await q.query(`select id from files where id=$1 and owner=$2 and kind='intro'`, [r.voiceId, userId]);
      if (!f) throw new Err('bad_file'); voice = f.id;
    }
    await L.hold(q, userId, p.tokens, rid);
    await q.query('insert into requests(id,user_id,host_id,kind,tokens,intro_enc,voice_id,expires_at) values($1,$2,$3,$4,$5,$6,$7,$8)',
      [rid, userId, r.hostId, r.kind, p.tokens, r.intro ? seal(r.intro) : null, voice, inMs(REQUEST_MS)]);
    after(() => hub.send(r.hostId, { t: 'request', id: rid }));
    return { id: rid };
  });
}

/** Any ending other than "accepted" returns every token. */
async function closeRequest(q: Q, after: After, r: any, status: 'declined' | 'expired' | 'cancelled') {
  await L.release(q, r.user_id, r.tokens, r.id);
  await q.query('update requests set status=$2, answered_at=now() where id=$1', [r.id, status]);
  after(() => { hub.send(r.user_id, { t: 'request_closed', id: r.id, status, ext: !!r.extends_session }); hub.send(r.host_id, { t: 'requests' }); });
}
const pendingReq = async (q: Q, rid: string, col: 'user_id' | 'host_id', who: string) => {
  const [r] = await q.query(`select * from requests where id=$1 and ${col}=$2 for update`, [rid, who]);
  if (!r) throw new Err('not_found', 404);
  if (r.status !== 'pending' || new Date(r.expires_at) < new Date()) throw new Err('request_gone', 409);
  return r;
};
export const cancelRequest = (u: string, rid: string) => db.tx(async (q, a) => closeRequest(q, a, await pendingReq(q, rid, 'user_id', u), 'cancelled'));
export const declineRequest = (h: string, rid: string) => db.tx(async (q, a) => closeRequest(q, a, await pendingReq(q, rid, 'host_id', h), 'declined'));

export const acceptRequest = (hostId: string, rid: string) => db.tx(async (q, after) => {
  const host = await L.lockUser(q, hostId);
  if (host.status !== 'active') throw new Err('not_active', 403);
  const r = await pendingReq(q, rid, 'host_id', hostId);
  const p = PRODUCTS[r.kind as Kind];
  if (r.extends_session) {
    const [s] = await q.query('select * from sessions where id=$1 for update', [r.extends_session]);
    if (!s || s.status !== 'active' || new Date(s.ends_at) <= new Date()) { throw new Err('request_gone', 409); }
    await q.query(`update sessions set tokens=tokens+$2, minutes=minutes+$3, ends_at=ends_at+($3||' minutes')::interval where id=$1`.replaceAll('$3', String(Number(p.minutes))), [s.id, r.tokens]);
    await q.query(`update requests set status='accepted', answered_at=now(), session_id=$2 where id=$1`, [rid, s.id]);
    after(() => [s.user_id, s.host_id].forEach(x => hub.send(x, { t: 'session', id: s.id })));
    return { sessionId: s.id };
  }
  if ((await q.query(`select 1 from sessions where host_id=$1 and status<>'ended'`, [hostId])).length) throw new Err('already_talking');
  if ((await q.query(`select 1 from sessions where user_id=$1 and status<>'ended'`, [r.user_id])).length) throw new Err('user_busy');
  const sid = id();
  await q.query('insert into sessions(id,user_id,host_id,kind,mode,tokens,minutes,connect_by) values($1,$2,$3,$4,$5,$6,$7,$8)',
    [sid, r.user_id, hostId, r.kind, p.mode, r.tokens, p.minutes, inMs(CONNECT_MS)]);
  await q.query(`update requests set status='accepted', answered_at=now(), session_id=$2 where id=$1`, [rid, sid]);
  // He is taken now, so his other open requests go back with full tokens.
  for (const o of await q.query(`select * from requests where user_id=$1 and status='pending' for update`, [r.user_id])) await closeRequest(q, after, o, 'cancelled');
  after(() => { hub.send(r.user_id, { t: 'accepted', id: rid, sessionId: sid }); hub.send(hostId, { t: 'requests' }); });
  return { sessionId: sid };
});

// ---------- sessions ----------
export async function party(q: Q, sid: string, who: string, lock = false) {
  const [s] = await q.query(`select * from sessions where id=$1 and (user_id=$2 or host_id=$2)${lock ? ' for update' : ''}`, [sid, who]);
  if (!s) throw new Err('not_found', 404);
  return s;
}
const both = (s: any, e: any) => { hub.send(s.user_id, e); hub.send(s.host_id, e); };

/** The clock starts only when both people are really there. */
export const join = (who: string, sid: string) => db.tx(async (q, after) => {
  const s = await party(q, sid, who, true);
  if (s.status === 'ended') return;
  const col = who === s.host_id ? 'host_joined' : 'user_joined';
  if (s[col]) return after(() => both(s, { t: 'peer_joined', id: sid, who }));
  s[col] = true;
  await q.query(`update sessions set ${col}=true${s.mode === 'voice' && col === 'host_joined' ? ', host_spoke=true' : ''} where id=$1`, [sid]);
  if (s.user_joined && s.host_joined && s.status === 'connecting')
    await q.query(`update sessions set status='active', started_at=now(), ends_at=now()+(minutes||' minutes')::interval where id=$1`, [sid]);
  after(() => { both(s, { t: 'session', id: sid }); both(s, { t: 'peer_joined', id: sid, who }); });
});

type EndReason = 'time' | 'user_end' | 'host_end' | 'host_gone' | 'no_show' | 'safety';
/** What he pays. Nothing if she never replied; by the minute if she left early; full price otherwise. */
export function chargeFor(s: { tokens: number; minutes: number; host_spoke: boolean; started_at: any }, reason: EndReason, now = Date.now()) {
  if (!s.started_at || !s.host_spoke || reason === 'no_show') return 0;
  if (reason === 'time' || reason === 'user_end') return s.tokens;
  const used = Math.min(s.minutes, Math.max(1, Math.ceil((now - new Date(s.started_at).getTime()) / 60e3)));
  return Math.min(s.tokens, Math.ceil(s.tokens * used / s.minutes));
}
export async function endSession(q: Q, after: After, s: any, reason: EndReason) {
  if (s.status === 'ended') return s;
  const charged = chargeFor(s, reason), pay = hostPay(charged);
  for (const r of await q.query(`select * from requests where extends_session=$1 and status='pending' for update`, [s.id])) await closeRequest(q, after, r, 'expired');
  await L.settle(q, s.user_id, s.host_id, s.tokens, charged, s.id);
  await q.query(`update sessions set status='ended', ended_at=now(), end_reason=$2, charged=$3, pay=$4 where id=$1`, [s.id, reason, charged, pay]);
  after(() => { both(s, { t: 'session', id: s.id }); both(s, { t: 'balance' }); });
}
export const leave = (who: string, sid: string) => db.tx(async (q, after) => {
  const s = await party(q, sid, who, true);
  const reason: EndReason = s.status === 'connecting' ? 'no_show' : who === s.host_id ? 'host_end' : hub.goneFor(s.host_id) > 20_000 ? 'host_gone' : 'user_end';
  await endSession(q, after, s, reason);
});

export async function sendMessage(who: string, sid: string, text: string, mid: string) {
  const v = check(text);
  const out = await db.tx(async (q, after) => {
    const s = await party(q, sid, who, true);
    if (s.status !== 'active' || new Date(s.ends_at) <= new Date()) throw new Err('session_over', 409);
    if (v.block) {
      const n = s.blocked_count + 1;
      await q.query('update sessions set blocked_count=$2 where id=$1', [sid, n]);
      return { blocked: true, escalate: n === 3 };
    }
    const [m] = await q.query('insert into messages(id,session_id,sender,body_enc,flag) values($1,$2,$3,$4,$5) on conflict(id) do nothing returning created_at', [mid, sid, who, seal(text), v.flag ?? null]);
    if (!m) return { dup: true };
    if (who === s.host_id && !s.host_spoke) await q.query('update sessions set host_spoke=true where id=$1', [sid]);
    after(() => both(s, { t: 'message', sid, m: { id: mid, from: who, kind: 'text', text, flag: v.flag ?? null, at: m.created_at } }));
    return { ok: true };
  });
  if (v.minor) await report(null, who, 'minor', sid, 'Automatic: a message mentions an age under 18');
  if ('escalate' in out && out.escalate) await report(null, who, 'harassment', sid, 'Automatic: three blocked sexual messages in one session');
  if ('blocked' in out) throw new Err('blocked_text');
  return { ok: true };
}

export const sendRose = (u: string, sid: string, key: string) => db.tx(async (q, after) => {
  await L.assertCanSpend(q, u, ROSE);
  const s = await party(q, sid, u, true);
  if (s.user_id !== u) throw new Err('forbidden', 403);
  if (s.status !== 'active') throw new Err('session_over', 409);
  if (!await L.gift(q, u, s.host_id, ROSE, sid, key)) return;
  const mid = id();
  const [m] = await q.query(`insert into messages(id,session_id,sender,kind,body_enc) values($1,$2,$3,'rose',$4) returning created_at`, [mid, sid, u, seal('rose')]);
  after(() => { both(s, { t: 'message', sid, m: { id: mid, from: u, kind: 'rose', text: '', flag: null, at: m.created_at } }); hub.send(u, { t: 'balance' }); });
});

export const askExtend = (u: string, sid: string) => db.tx(async (q, after) => {
  const s0 = await party(q, sid, u);
  if (s0.user_id !== u) throw new Err('forbidden', 403);
  const kind: Kind = s0.mode === 'voice' ? 'voice' : 'standard', p = PRODUCTS[kind], rid = id();
  await L.assertCanSpend(q, u, p.tokens);
  const s = await party(q, sid, u, true);
  if (s.status !== 'active') throw new Err('session_over', 409);
  if ((await q.query(`select 1 from requests where user_id=$1 and host_id=$2 and status='pending'`, [u, s.host_id])).length) throw new Err('already_asked');
  await L.hold(q, u, p.tokens, rid);
  await q.query('insert into requests(id,user_id,host_id,kind,tokens,extends_session,expires_at) values($1,$2,$3,$4,$5,$6,$7)', [rid, u, s.host_id, kind, p.tokens, sid, new Date(s.ends_at)]);
  after(() => hub.send(s.host_id, { t: 'extend_ask', id: rid, sid, minutes: p.minutes, pay: hostPay(p.tokens) }));
});

// ---------- safety ----------
async function dropLive(q: Q, after: After, who: string, reason: EndReason) {
  for (const s of await q.query(`select * from sessions where (user_id=$1 or host_id=$1) and status<>'ended' for update`, [who])) await endSession(q, after, s, reason);
  for (const r of await q.query(`select * from requests where (user_id=$1 or host_id=$1) and status='pending' for update`, [who])) await closeRequest(q, after, r, 'cancelled');
}
export async function freeze(q: Q, after: After, who: string, status: 'frozen' | 'removed' | 'deleted' | 'underage') {
  await dropLive(q, after, who, 'safety');
  await q.query(`update users set prev_status=case when status in('frozen','removed') then prev_status else status end, status=$2 where id=$1`, [who, status]);
  await q.query('update hosts set available=false where user_id=$1', [who]);
  after(() => { hub.send(who, { t: 'me' }); countChanged(); });
}
export const report = (by: string | null, subject: string | null, cat: ReportCat, sid: string | null, details = '') => db.tx(async (q, after) => {
  const c = REPORTS[cat], rid = id();
  if (by && sid) { const s = await party(q, sid, by); subject = s.user_id === by ? s.host_id : s.user_id; }
  await q.query('insert into reports(id,reporter_id,subject_id,session_id,category,sev,details_enc,due_at) values($1,$2,$3,$4,$5,$6,$7,$8)',
    [rid, by, subject, sid, cat, c.sev, details ? seal(details) : null, inMs(c.hours * 3600e3)]);
  await audit(q, by, 'report.' + cat, subject, sid ?? undefined);
  if (c.freeze && subject) { await freeze(q, after, subject, 'frozen'); await audit(q, null, 'freeze', subject, 'automatic after ' + cat + ' report'); }
  return { id: rid, hours: c.hours };
});
export const block = (by: string, who: string) => db.tx(async (q, after) => {
  await q.query('insert into blocks(by_id,who_id) values($1,$2) on conflict do nothing', [by, who]);
  await q.query('delete from favs where (user_id=$1 and host_id=$2) or (user_id=$2 and host_id=$1)', [by, who]);
  for (const s of await q.query(`select * from sessions where status<>'ended' and ((user_id=$1 and host_id=$2) or (user_id=$2 and host_id=$1)) for update`, [by, who]))
    await endSession(q, after, s, s.status === 'connecting' ? 'no_show' : by === s.host_id ? 'host_end' : 'user_end');
  for (const r of await q.query(`select * from requests where status='pending' and ((user_id=$1 and host_id=$2) or (user_id=$2 and host_id=$1)) for update`, [by, who])) await closeRequest(q, after, r, by === r.user_id ? 'cancelled' : 'declined');
});

export async function setAvailable(hostId: string, on: boolean) {
  await db.tx(async (q, after) => {
    const [h] = await q.query('select h.*, u.status as ustatus from hosts h join users u on u.id=h.user_id where user_id=$1 for update of h', [hostId]);
    if (on && (h?.status !== 'approved' || h.ustatus !== 'active')) throw new Err('not_approved', 403);
    if (on && new Date(h.recheck_due) < new Date()) throw new Err('recheck_needed');
    await q.query('update hosts set available=$2 where user_id=$1', [hostId, on]);
    if (!on) for (const r of await q.query(`select * from requests where host_id=$1 and status='pending' and extends_session is null for update`, [hostId])) await closeRequest(q, after, r, 'expired');
    if (on && !h.available) {
      const [u] = await q.query('select alias from users where id=$1', [hostId]);
      const f = await q.query('select user_id from favs where host_id=$1', [hostId]);
      after(() => f.forEach(x => hub.send(x.user_id, { t: 'fav_online', alias: u.alias })));
    }
  });
  await countChanged();
}

export async function deleteAccount(u: string) {
  const files = await db.tx(async (q, after) => {
    await dropLive(q, after, u, 'safety');
    const left = await L.tokens(q, u);
    if (left > 0) await q.query(`insert into reports(id,subject_id,category,sev,details_enc,due_at) values($1,$2,'refund',4,$3,$4)`, [id(), u, seal(`Account deleted with ${left} unspent tokens. Refund the matching orders.`), inMs(24 * 3600e3)]);
    await q.query(`update users set status='deleted', alias=null, phone_hash=null, phone_enc=null, prefs='{}' where id=$1`, [u]);
    await q.query(`update hosts set available=false, bio='', tags='[]', photo_id=null, photo_pending=null, selfie_id=null where user_id=$1`, [u]);
    await q.query('delete from logins where user_id=$1', [u]);
    await q.query('delete from favs where user_id=$1 or host_id=$1', [u]);
    await audit(q, u, 'account.delete', u);
    return q.query('select id from files where owner=$1', [u]);
  });
  for (const f of files) await deleteFile(f.id);
  hub.kick(u); await countChanged();
}

// ---------- clock ----------
let busy = false, ticks = 0;
export async function tick() {
  if (busy) return; busy = true;
  try {
    const reqs = await db.query(`select id from requests where status='pending' and expires_at<=now()`);
    for (const { id: rid } of reqs) await db.tx(async (q, a) => {
      const [r] = await q.query(`select * from requests where id=$1 and status='pending' for update`, [rid]);
      if (r) await closeRequest(q, a, r, 'expired');
    });
    const live = await db.query(`select id,host_id,status,connect_by,ends_at from sessions where status<>'ended'`);
    for (const s of live) {
      const now = Date.now();
      const why: EndReason | null = s.status === 'connecting' ? (+new Date(s.connect_by) <= now ? 'no_show' : null)
        : +new Date(s.ends_at) <= now ? 'time' : hub.goneFor(s.host_id) > GONE_MS ? 'host_gone' : null;
      if (why) await db.tx(async (q, a) => {
        const [x] = await q.query('select * from sessions where id=$1 for update', [s.id]);
        if (why === 'time' && +new Date(x.ends_at) > Date.now()) return; // extended meanwhile
        if (why === 'no_show' && x.status !== 'connecting') return;
        await endSession(q, a, x, why);
      });
    }
    if (++ticks % 10 === 0) await everyTen();
    if (ticks % 3600 === 5) await retention();
  } catch (e) { console.error('[tick]', e); } finally { busy = false; }
}
let lastCount = -1;
async function everyTen() {
  const on = await onlineHosts();
  if (isOpen(await settings())) for (const h of on) if (!h.demo)
    await db.query(`insert into online_time(host_id,day,seconds) values($1,(now() at time zone 'Asia/Kolkata')::date,10) on conflict(host_id,day) do update set seconds=online_time.seconds+10`, [h.user_id]);
  await db.query(`update hosts set available=false where available and recheck_due<=now()`);
  if (on.length !== lastCount) { lastCount = on.length; await countChanged(); }
}
/** Chats nobody reported are erased after 90 days. */
export async function retention() {
  const old = await db.query(`select id from sessions s where status='ended' and not purged and ended_at<now()-interval '90 days' and not exists(select 1 from reports r where r.session_id=s.id)`);
  for (const s of old) {
    const v = await db.query('select voice_id from requests where session_id=$1 and voice_id is not null', [s.id]);
    await db.query('delete from messages where session_id=$1', [s.id]);
    await db.query('update requests set intro_enc=null, voice_id=null where session_id=$1', [s.id]);
    await db.query('update sessions set purged=true where id=$1', [s.id]);
    for (const f of v) await deleteFile(f.voice_id);
  }
  await db.query(`update requests set intro_enc=null where session_id is null and status<>'pending' and created_at<now()-interval '90 days'`);
  const strays = await db.query(`select id from files f where kind='intro' and created_at<now()-interval '1 day' and not exists(select 1 from requests r where r.voice_id=f.id and (r.session_id is not null or r.status='pending'))`);
  for (const f of strays) await deleteFile(f.id);
  await db.query('delete from logins where expires_at<now()'); await db.query('delete from otps where expires_at<now()');
}
export const readMessages = async (q: Q, sid: string) =>
  (await q.query('select * from messages where session_id=$1 order by created_at', [sid])).map(m => ({ id: m.id, from: m.sender, kind: m.kind, text: m.kind === 'rose' ? '' : open(m.body_enc), flag: m.flag, at: m.created_at }));
