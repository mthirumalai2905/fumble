import crypto from 'node:crypto';
import { z } from 'zod';
import { LANGS, PACKS, PRODUCTS, REPORTS, ROSE, STYLES, TAGS, MAX_LIMIT, hostPay, type Kind } from '../shared/pricing.ts';
import { config, live } from './config.ts';
import { id, mac, same, seal, sha, token, open } from './crypto.ts';
import { audit, db, Err, IST_DAY, isOpen, settings } from './db.ts';
import * as D from './domain.ts';
import * as F from './files.ts';
import { cookieToken, limit, route, setCookie } from './http.ts';
import { hub } from './hub.ts';
import * as L from './ledger.ts';
import { publicTextOk } from './moderation.ts';
import * as P from './payments.ts';
import { kyc, sandboxBankPays, sms } from './providers.ts';

const phoneZ = z.string().transform(s => s.replace(/[^\d]/g, '').replace(/^(91|0)(?=\d{10}$)/, '')).pipe(z.string().regex(/^[6-9]\d{9}$/));
const uiLang = z.enum(['hi', 'ta', 'en']);
const alias = z.string().trim().min(2).max(20);
const okPublic = (...s: (string | undefined)[]) => { if (s.some(x => x && !publicTextOk(x))) throw new Err('no_contact_info'); };

route('GET', '/api/config', 'any', null, async () => {
  const s = await settings(), openNow = isOpen(s);
  return { mode: config.mode, open: openNow, hours: s.hours_on ? [s.open_from, s.open_to] : null, online: openNow ? (await D.onlineHosts()).length : 0, grievance: config.grievance, company: config.company };
});

// ---------- sign in ----------
async function signIn(res: any, userId: string) {
  const t = token();
  await db.query(`insert into logins(token_hash,user_id,expires_at) values($1,$2,now()+interval '30 days')`, [sha(t), userId]);
  setCookie(res, t);
}
route('POST', '/api/auth/otp', 'any', z.object({ phone: phoneZ }), async c => {
  limit('otp-ip:' + c.ip, 20, 3600); limit('otp:' + c.body.phone, 5, 900);
  const code = String(crypto.randomInt(100000, 1000000)), h = mac('phone', c.body.phone);
  await db.query(`insert into otps(phone_hash,code_hash,expires_at) values($1,$2,now()+interval '5 minutes') on conflict(phone_hash) do update set code_hash=$2, expires_at=now()+interval '5 minutes', attempts=0`, [h, mac('otp', h + code)]);
  if (sms) await sms.sendOtp(c.body.phone, code);
  return live ? {} : { stagingCode: code };
});
route('POST', '/api/auth/verify', 'any', z.object({ phone: phoneZ, code: z.string().regex(/^\d{6}$/), lang: uiLang }), async c => {
  limit('verify:' + c.ip, 40, 900);
  const h = mac('phone', c.body.phone);
  const [o] = await db.query('update otps set attempts=attempts+1 where phone_hash=$1 and expires_at>now() returning *', [h]);
  if (!o || o.attempts > 5 || !same(o.code_hash, mac('otp', h + c.body.code))) throw new Err('wrong_code');
  await db.query('delete from otps where phone_hash=$1', [h]);
  let [u] = await db.query('select id from users where phone_hash=$1', [h]);
  if (!u) {
    const admin = config.adminPhones.includes(c.body.phone);
    [u] = await db.query('insert into users(id,role,status,phone_hash,phone_enc,lang,alias,adult) values($1,$2,$3,$4,$5,$6,$7,$8) returning id',
      [id(), admin ? 'admin' : 'user', admin ? 'active' : 'new', h, seal(c.body.phone), c.body.lang, admin ? 'Operator' : null, admin]);
  }
  await signIn(c.res, u.id); return {};
});
if (!live) route('POST', '/api/auth/demo', 'any', z.object({ as: z.enum(['user', 'host', 'admin']) }), async c => {
  const [u] = await db.query('select id from users where id=$1', ['demo-login-' + c.body.as]);
  if (!u) throw new Err('not_found', 404);
  await signIn(c.res, u.id); return {};
});
route('POST', '/api/auth/logout', 'login', null, async c => {
  await db.query('delete from logins where token_hash=$1', [sha(cookieToken(c.headers)!)]);
  if (c.user.role === 'host') await D.setAvailable(c.user.id, false);
  setCookie(c.res, null); return {};
});

// ---------- me ----------
route('GET', '/api/me', 'any', null, async c => {
  const u = c.user; if (!u) return { user: null };
  const [live_] = await db.query(`select id from sessions where (user_id=$1 or host_id=$1) and status<>'ended'`, [u.id]);
  const out: any = { user: { id: u.id, role: u.role, alias: u.alias, lang: u.lang, status: u.status, prefs: u.prefs, breakUntil: u.break_until && new Date(u.break_until) > new Date() ? u.break_until : null }, liveSession: live_?.id ?? null };
  if (u.role === 'user') Object.assign(out, { balance: await L.tokens(db, u.id), held: await L.balance(db, `u:${u.id}:held`), limit: L.effectiveLimit(u), pendingLimit: u.pending_limit && new Date(u.pending_limit_at) > new Date() ? { value: u.pending_limit, at: u.pending_limit_at } : null, spentToday: await L.spentToday(db, u.id) });
  if (u.role === 'host') out.host = await hostView(u.id);
  return out;
});
async function hostView(uid: string) {
  const [h] = await db.query('select * from hosts where user_id=$1', [uid]); if (!h) return null;
  return { status: h.status, bio: h.bio, tags: h.tags, langs: h.langs, voiceOk: h.voice_ok, photo: F.link(h.photo_id, uid), photoPending: F.link(h.photo_pending, uid),
    checks: { id: h.chk_id, selfie: h.chk_selfie, call: h.chk_call, bank: h.chk_bank }, slot: h.call_slot, bankLast4: h.bank_last4, contract: !!h.contract_at, note: h.note,
    available: h.available, recheckDue: h.recheck_due, recheckPending: h.recheck_pending };
}
route('POST', '/api/me/profile', 'login', z.object({
  as: z.enum(['user', 'host']), alias, lang: uiLang, born: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), terms: z.literal(true),
  prefs: z.object({ langs: z.array(z.enum(LANGS)).min(1), tags: z.array(z.enum(TAGS)).max(6), mode: z.enum(['text', 'voice', 'both']), style: z.enum(STYLES).optional() }),
}), async c => {
  if (c.user.status !== 'new') throw new Err('forbidden', 403);
  okPublic(c.body.alias);
  const b = new Date(c.body.born), cut = new Date(); cut.setFullYear(cut.getFullYear() - 18);
  if (isNaN(+b) || b.getFullYear() < 1920) throw new Err('bad_input');
  if (b > cut) { // The birth date itself is never stored.
    await db.query(`update users set status='underage' where id=$1`, [c.user.id]); await audit(db, null, 'signup.underage', c.user.id); throw new Err('underage', 403);
  }
  const s = await settings(), status = c.body.as === 'user' && s.waitlist_on ? 'waitlist' : 'active';
  await db.query(`update users set role=$2, alias=$3, lang=$4, prefs=$5::jsonb, adult=true, terms_at=now(), status=$6 where id=$1`, [c.user.id, c.body.as, c.body.alias, c.body.lang, JSON.stringify(c.body.prefs), status]);
  if (c.body.as === 'host') await db.query('insert into hosts(user_id,langs,tags) values($1,$2::jsonb,$3::jsonb) on conflict do nothing', [c.user.id, JSON.stringify(c.body.prefs.langs), JSON.stringify(c.body.prefs.tags)]);
  return { status };
});
route('POST', '/api/me/lang', 'login', z.object({ lang: uiLang }), async c => { await db.query('update users set lang=$2 where id=$1', [c.user.id, c.body.lang]); });
route('POST', '/api/me/limit', 'user', z.object({ limit: z.number().int().min(0).max(MAX_LIMIT) }), async c => {
  const cur = L.effectiveLimit(c.user);
  if (c.body.limit <= cur) await db.query('update users set daily_limit=$2, pending_limit=null, pending_limit_at=null where id=$1', [c.user.id, c.body.limit]);
  else await db.query(`update users set daily_limit=$2, pending_limit=$3, pending_limit_at=now()+interval '24 hours' where id=$1`, [c.user.id, cur, c.body.limit]);
});
route('POST', '/api/me/break', 'user', z.object({ days: z.union([z.literal(1), z.literal(7), z.literal(30)]) }), async c => {
  await db.query(`update users set break_until=greatest(coalesce(break_until,now()), now()+($2::text||' days')::interval) where id=$1`, [c.user.id, String(c.body.days)]);
  for (const r of await db.query(`select id from requests where user_id=$1 and status='pending'`, [c.user.id])) await D.cancelRequest(c.user.id, r.id).catch(() => {});
});
route('DELETE', '/api/me', 'login', null, async c => {
  if (c.user.role === 'admin' || c.user.demo) throw new Err('forbidden', 403);
  if (['frozen', 'underage'].includes(c.user.status)) throw new Err('under_review', 403);
  await D.deleteAccount(c.user.id); setCookie(c.res, null); return {};
});

// ---------- discover ----------
const card = (h: any, viewer: string, busy: Set<string>, favs: Set<string>) => ({ id: h.user_id, alias: h.alias, bio: h.bio, tags: h.tags, langs: h.langs, voiceOk: h.voice_ok, photo: F.link(h.photo_id, viewer), demo: h.demo, busy: busy.has(h.user_id), fav: favs.has(h.user_id), online: true });
const busySet = async () => new Set((await db.query(`select host_id from sessions where status<>'ended'`)).map(x => x.host_id as string));
const favSet = async (u: string) => new Set((await db.query('select host_id from favs where user_id=$1', [u])).map(x => x.host_id as string));
route('GET', '/api/discover', 'user', null, async c => {
  const s = await settings(); if (!isOpen(s)) return { open: false, hours: [s.open_from, s.open_to], hosts: [] };
  const hidden = new Set((await db.query('select case when by_id=$1 then who_id else by_id end as x from blocks where by_id=$1 or who_id=$1', [c.user.id])).map(x => x.x));
  const busy = await busySet(), favs = await favSet(c.user.id), p = c.user.prefs;
  const fit = (h: any) => h.langs.filter((l: string) => p.langs?.includes(l)).length * 3 + h.tags.filter((t: string) => p.tags?.includes(t)).length + (busy.has(h.user_id) ? -10 : 0);
  const hosts = (await D.onlineHosts()).filter(h => !hidden.has(h.user_id)).sort((a, b) => fit(b) - fit(a));
  return { open: true, hosts: hosts.map(h => card(h, c.user.id, busy, favs)) };
});
route('GET', '/api/favs', 'user', null, async c => {
  const rows = await db.query(`select h.*, u.alias, u.demo from favs f join hosts h on h.user_id=f.host_id join users u on u.id=h.user_id where f.user_id=$1 and h.status='approved' and u.status='active' order by u.alias`, [c.user.id]);
  const busy = await busySet(), favs = await favSet(c.user.id);
  return rows.map(h => ({ ...card(h, c.user.id, busy, favs), online: h.available && hub.online(h.user_id) }));
});
route('POST', '/api/favs/:id', 'user', z.object({ on: z.boolean() }), async c => {
  if (c.body.on) await db.query(`insert into favs(user_id,host_id) select $1, user_id from hosts where user_id=$2 and status='approved' on conflict do nothing`, [c.user.id, c.params[0]]);
  else await db.query('delete from favs where user_id=$1 and host_id=$2', [c.user.id, c.params[0]]);
});
route('POST', '/api/blocks/:id', 'login', null, async c => { await D.block(c.user.id, c.params[0]); });

// ---------- requests ----------
route('POST', '/api/requests', 'user', z.object({ hostId: z.string(), kind: z.enum(['standard', 'priority', 'voice']), intro: z.string().trim().max(140).optional(), voiceId: z.string().optional() }), async c => { limit('req:' + c.user.id, 20, 600); return D.createRequest(c.user.id, c.body); });
route('POST', '/api/requests/:id/cancel', 'user', null, async c => { await D.cancelRequest(c.user.id, c.params[0]); });
route('POST', '/api/requests/:id/accept', 'host', null, c => D.acceptRequest(c.user.id, c.params[0]));
route('POST', '/api/requests/:id/decline', 'host', null, async c => { await D.declineRequest(c.user.id, c.params[0]); });
route('GET', '/api/requests', 'login', null, async c => {
  if (c.user.role === 'host') {
    const rows = await db.query(`select r.*, u.alias, u.prefs, (select count(*)::int from sessions s where s.user_id=r.user_id and s.host_id=r.host_id and s.charged>0) as met
      from requests r join users u on u.id=r.user_id where r.host_id=$1 and r.status='pending' and r.expires_at>now() order by (r.kind='priority') desc, r.created_at`, [c.user.id]);
    return rows.map(r => ({ id: r.id, alias: r.alias, langs: r.prefs.langs ?? [], tags: r.prefs.tags ?? [], met: r.met, kind: r.kind, pay: hostPay(r.tokens), minutes: PRODUCTS[r.kind as Kind].minutes, intro: r.intro_enc ? open(r.intro_enc) : null, voice: F.link(r.voice_id, c.user.id), ext: r.extends_session, expiresAt: r.expires_at }));
  }
  const rows = await db.query(`select r.*, u.alias from requests r join users u on u.id=r.host_id where r.user_id=$1 and r.extends_session is null and r.created_at>now()-interval '1 day' and r.status<>'accepted' order by r.created_at desc limit 20`, [c.user.id]);
  return rows.map(r => ({ id: r.id, hostId: r.host_id, alias: r.alias ?? '—', kind: r.kind, tokens: r.tokens, status: r.status, expiresAt: r.expires_at, at: r.created_at }));
});

// ---------- sessions ----------
route('GET', '/api/sessions', 'login', null, async c => {
  const rows = await db.query(`select s.*, u.alias as ua, h.alias as ha, hh.photo_id from sessions s join users u on u.id=s.user_id join users h on h.id=s.host_id join hosts hh on hh.user_id=s.host_id where s.user_id=$1 or s.host_id=$1 order by s.created_at desc limit 50`, [c.user.id]);
  return rows.map(s => sessionView(s, c.user.id));
});
const sessionView = (s: any, me: string) => {
  const isHost = s.host_id === me;
  return { id: s.id, isHost, peerId: isHost ? s.user_id : s.host_id, alias: (isHost ? s.ua : s.ha) ?? '—', photo: isHost ? null : F.link(s.photo_id, me), kind: s.kind, mode: s.mode, minutes: s.minutes, status: s.status, connectBy: s.connect_by, startedAt: s.started_at, endsAt: s.ends_at, endedAt: s.ended_at, reason: s.end_reason, createdAt: s.created_at, now: new Date(),
    peerJoined: isHost ? s.user_joined : s.host_joined, ...(isHost ? { pay: s.pay } : { tokens: s.tokens, charged: s.charged, refunded: s.refunded }) };
};
route('GET', '/api/sessions/:id', 'login', null, async c => {
  const [s] = await db.query(`select s.*, u.alias as ua, h.alias as ha, h.demo, hh.photo_id from sessions s join users u on u.id=s.user_id join users h on h.id=s.host_id join hosts hh on hh.user_id=s.host_id where s.id=$1 and (s.user_id=$2 or s.host_id=$2)`, [c.params[0], c.user.id]);
  if (!s) throw new Err('not_found', 404);
  const [r] = await db.query(`select id,extends_session,status,kind,tokens from requests where extends_session=$1 and status='pending'`, [s.id]);
  const [first] = await db.query('select intro_enc, voice_id from requests where session_id=$1 and extends_session is null', [s.id]);
  const [f] = await db.query('select 1 as x from favs where user_id=$1 and host_id=$2', [s.user_id, s.host_id]);
  return { ...sessionView(s, c.user.id), demo: s.host_id.startsWith('demo-host-'), fav: !!f, intro: first?.intro_enc ? open(first.intro_enc) : null, introVoice: F.link(first?.voice_id ?? null, c.user.id),
    ext: r ? { id: r.id, minutes: PRODUCTS[r.kind as Kind].minutes, ...(c.user.role === 'host' ? { pay: hostPay(r.tokens) } : { tokens: r.tokens }) } : null, messages: await D.readMessages(db, s.id),
    ice: s.mode === 'voice' ? { servers: config.turn ? [config.turn] : [], relayOnly: !!config.turn } : null };
});
route('POST', '/api/sessions/:id/messages', 'login', z.object({ text: z.string().trim().min(1).max(600), id: z.string().regex(/^[\w-]{10,40}$/) }), async c => { limit('msg:' + c.user.id, 40, 30); return D.sendMessage(c.user.id, c.params[0], c.body.text, c.body.id); });
route('POST', '/api/sessions/:id/end', 'login', null, async c => { await D.leave(c.user.id, c.params[0]); });
route('POST', '/api/sessions/:id/rose', 'user', z.object({ key: z.string().regex(/^[\w-]{10,40}$/) }), async c => { await D.sendRose(c.user.id, c.params[0], c.body.key); });
route('POST', '/api/sessions/:id/extend', 'user', null, async c => { await D.askExtend(c.user.id, c.params[0]); });
route('POST', '/api/reports', 'login', z.object({ sessionId: z.string().optional(), subjectId: z.string().optional(), category: z.enum(Object.keys(REPORTS) as [keyof typeof REPORTS]), details: z.string().max(1000).optional() }), async c => {
  limit('rep:' + c.user.id, 10, 3600);
  if (!c.body.sessionId && !c.body.subjectId) throw new Err('bad_input');
  if (!c.body.sessionId && !(await db.query('select 1 from hosts where user_id=$1', [c.body.subjectId])).length) throw new Err('not_found', 404);
  return D.report(c.user.id, c.body.subjectId ?? null, c.body.category, c.body.sessionId ?? null, c.body.details);
});

// ---------- files ----------
route('POST', '/api/files', 'login', null, async c => {
  if (c.user.status !== 'active') throw new Err('not_active', 403);
  const kind = c.query.get('kind') as any; limit('file:' + c.user.id, 20, 600);
  if (!(c.user.role === 'host' ? ['photo', 'selfie'] : ['intro']).includes(kind)) throw new Err('forbidden', 403);
  if (!c.raw.length) throw new Err('bad_file');
  return { id: await F.saveFile(c.user.id, kind, c.raw) };
});
route('GET', '/api/files/:id', 'login', null, async c => {
  const f = await F.readFile(c.params[0], c.query.get('e') ?? '', c.query.get('s') ?? '', c.user.id);
  c.res.writeHead(200, { 'content-type': f.mime, 'cache-control': 'private, max-age=1800', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" }); c.res.end(f.data);
});

// ---------- wallet ----------
route('GET', '/api/wallet', 'user', null, async c => {
  const h = await db.query(`select t.kind, t.created_at as at, sum(e.amount)::int as n, max(coalesce(ha.alias, hb.alias)) as alias from ledger_entry e join ledger_tx t on t.id=e.tx_id
    left join requests r on r.id=t.ref left join users ha on ha.id=r.host_id left join sessions s on s.id=t.ref left join users hb on hb.id=s.host_id
    where e.account=$1 group by t.id, t.kind, t.created_at order by t.created_at desc limit 100`, [`u:${c.user.id}:tok`]);
  return { packs: PACKS, history: h, bought: await L.boughtToday(db, c.user.id) };
});
route('POST', '/api/orders', 'user', z.object({ pack: z.number().int() }), c => { limit('ord:' + c.user.id, 10, 600); return P.createOrder(c.user.id, c.body.pack); });
route('GET', '/api/orders/:id', 'user', null, async c => {
  const [o] = await db.query('select id,tokens,paise,status,provider from orders where id=$1 and user_id=$2', [c.params[0], c.user.id]);
  if (!o) throw new Err('not_found', 404); return o;
});
route('POST', '/api/webhooks/payment', 'any', null, async c => { await P.handleWebhook(c.raw.toString(), c.headers); });
if (!live) route('POST', '/api/sandbox/pay', 'user', z.object({ orderId: z.string(), ok: z.boolean() }), async c => {
  const [o] = await db.query('select * from orders where id=$1 and user_id=$2', [c.body.orderId, c.user.id]);
  if (!o) throw new Err('not_found', 404);
  if (o.status !== 'created') throw new Err('request_gone', 409);
  const w = await sandboxBankPays(o.id, o.paise, c.body.ok); await P.handleWebhook(w.raw, w.headers);
});

// ---------- host ----------
const own = async (uid: string) => { const [h] = await db.query('select * from hosts where user_id=$1', [uid]); if (!h) throw new Err('not_found', 404); return h; };
const myFile = async (uid: string, fid: string, kind: string) => { if (!(await db.query('select 1 from files where id=$1 and owner=$2 and kind=$3', [fid, uid, kind])).length) throw new Err('bad_file'); };
route('POST', '/api/host/profile', 'host', z.object({ alias, bio: z.string().trim().max(160), tags: z.array(z.enum(TAGS)).min(1).max(5), langs: z.array(z.enum(LANGS)).min(1), voiceOk: z.boolean() }), async c => {
  okPublic(c.body.alias, c.body.bio);
  await db.query('update users set alias=$2 where id=$1', [c.user.id, c.body.alias]);
  await db.query('update hosts set bio=$2,tags=$3::jsonb,langs=$4::jsonb,voice_ok=$5 where user_id=$1', [c.user.id, c.body.bio, JSON.stringify(c.body.tags), JSON.stringify(c.body.langs), c.body.voiceOk]);
});
route('POST', '/api/host/photo', 'host', z.object({ fileId: z.string().nullable() }), async c => {
  const h = await own(c.user.id);
  if (c.body.fileId === null) { // Removing a photo needs no approval.
    await db.query('update hosts set photo_id=null, photo_pending=null where user_id=$1', [c.user.id]);
    for (const f of [h.photo_id, h.photo_pending]) if (f) await F.deleteFile(f); return;
  }
  await myFile(c.user.id, c.body.fileId, 'photo');
  // A new photo always needs a fresh selfie and a human look before men can see it.
  await db.query(`update hosts set photo_pending=$2, chk_selfie=case when status='approved' then chk_selfie else 'none' end where user_id=$1`, [c.user.id, c.body.fileId]);
  if (h.photo_pending) await F.deleteFile(h.photo_pending);
});
route('POST', '/api/host/kyc', 'host', z.object({ consent: z.literal(true) }), async c => {
  const h = await own(c.user.id); if (h.chk_id === 'passed') return;
  const r = await kyc.verifyId(c.user.id);
  if (r.ok && !r.adult) { await db.tx(async (q, a) => { await D.freeze(q, a, c.user.id, 'underage'); await audit(q, null, 'kyc.underage', c.user.id); }); throw new Err('underage', 403); }
  await db.query('update hosts set chk_id=$2, kyc_ref=$3 where user_id=$1', [c.user.id, r.ok ? 'passed' : 'failed', r.ref]);
});
route('POST', '/api/host/selfie', 'host', z.object({ fileId: z.string() }), async c => {
  const h = await own(c.user.id); await myFile(c.user.id, c.body.fileId, 'selfie');
  await db.query(`update hosts set selfie_id=$2, chk_selfie=case when status='approved' then chk_selfie else 'pending' end, recheck_pending=(status='approved') where user_id=$1`, [c.user.id, c.body.fileId]);
  if (h.selfie_id) await F.deleteFile(h.selfie_id);
});
route('POST', '/api/host/slot', 'host', z.object({ slot: z.enum(['morning', 'afternoon', 'evening']) }), async c => { await db.query(`update hosts set call_slot=$2, chk_call=case when chk_call='passed' then 'passed' else 'pending' end where user_id=$1`, [c.user.id, c.body.slot]); });
route('POST', '/api/host/bank', 'host', z.object({ account: z.string().regex(/^\d{9,18}$/), ifsc: z.string().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/) }), async c => {
  const h = await own(c.user.id); if (h.chk_id !== 'passed') throw new Err('id_first');
  const r = await kyc.verifyBank(h.kyc_ref, c.body.account, c.body.ifsc); if (!r.ok) throw new Err('bank_name');
  await db.query(`update hosts set chk_bank='passed', bank_ref=$2, bank_last4=$3 where user_id=$1`, [c.user.id, r.ref, c.body.account.slice(-4)]);
  await audit(db, c.user.id, 'host.bank_changed', c.user.id);
});
route('POST', '/api/host/submit', 'host', z.object({ contract: z.literal(true) }), async c => {
  const h = await own(c.user.id);
  if (!['draft', 'rejected'].includes(h.status)) throw new Err('forbidden', 403);
  if (h.chk_id !== 'passed' || h.chk_bank !== 'passed' || h.chk_selfie !== 'pending' || !h.call_slot || !h.tags.length) throw new Err('steps_left');
  await db.query(`update hosts set status='submitted', contract_at=now(), note=null where user_id=$1`, [c.user.id]);
});
route('POST', '/api/host/available', 'host', z.object({ on: z.boolean() }), async c => { await D.setAvailable(c.user.id, c.body.on); });
route('GET', '/api/host/earnings', 'host', null, async c => {
  const u = c.user.id;
  const rows = await db.query(`select t.kind, t.created_at as at, e.amount::int as n, s.kind as skind, s.charged, a.alias from ledger_entry e join ledger_tx t on t.id=e.tx_id left join sessions s on s.id=t.ref left join users a on a.id=s.user_id where e.account=$1 order by t.created_at desc limit 100`, [`h:${u}:earn`]);
  const [today] = await db.query(`select coalesce(sum(e.amount),0)::int as n from ledger_entry e join ledger_tx t on t.id=e.tx_id where e.account=$1 and t.kind in('settle','gift','guarantee') and e.created_at>=${IST_DAY}`, [`h:${u}:earn`]);
  const ist = new Date(Date.now() + 5.5 * 3600e3), add = ((8 - ist.getUTCDay()) % 7) || 7; ist.setUTCDate(ist.getUTCDate() + add);
  const [h] = await db.query('select bank_last4 from hosts where user_id=$1', [u]);
  return { due: await L.balance(db, `h:${u}:earn`) / 100, today: today.n / 100, next: ist.toISOString().slice(0, 10), last4: h?.bank_last4, rows: rows.map(r => ({ kind: r.kind, at: r.at, rupees: r.n / 100, skind: r.skind, alias: r.alias })), payouts: await db.query('select id,rupees,status,bank_last4,created_at,paid_at from payouts where host_id=$1 order by created_at desc limit 20', [u]) };
});
