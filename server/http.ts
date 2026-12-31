import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';
import { config, live } from './config.ts';
import { sha } from './crypto.ts';
import { db, Err } from './db.ts';

export type Ctx = { user: any; body: any; raw: Buffer; params: string[]; query: URLSearchParams; ip: string; headers: IncomingMessage['headers']; res: ServerResponse };
type Need = 'any' | 'login' | 'user' | 'host' | 'admin';
type Route = { m: string; re: RegExp; need: Need; schema: z.ZodType | null; fn: (c: Ctx) => Promise<any> };
const routes: Route[] = [];
export function route(m: string, path: string, need: Need, schema: z.ZodType | null, fn: Route['fn']) {
  routes.push({ m, re: new RegExp('^' + path.replace(/:\w+/g, '([\\w-]+)') + '$'), need, schema, fn });
}

const buckets = new Map<string, { n: number; until: number }>();
setInterval(() => { const t = Date.now(); buckets.forEach((b, k) => b.until < t && buckets.delete(k)); }, 60e3).unref();
export function limit(key: string, max: number, secs: number) {
  const t = Date.now(); let b = buckets.get(key);
  if (!b || b.until < t) buckets.set(key, b = { n: 0, until: t + secs * 1000 });
  if (++b.n > max) throw new Err('slow_down', 429);
}

export const cookieToken = (h: IncomingMessage['headers']) => /(?:^|;\s*)bp=([\w-]+)/.exec(h.cookie ?? '')?.[1];
export async function whoIs(h: IncomingMessage['headers']) {
  const t = cookieToken(h); if (!t) return null;
  const [u] = await db.query('select u.* from logins l join users u on u.id=l.user_id where l.token_hash=$1 and l.expires_at>now()', [sha(t)]);
  return u ?? null;
}
export const setCookie = (res: ServerResponse, t: string | null) =>
  res.setHeader('set-cookie', `bp=${t ?? ''}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${t ? 30 * 86400 : 0}${live ? '; Secure' : ''}`);

/** Only our own pages may change anything. */
export function sameOrigin(req: IncomingMessage) {
  const o = req.headers.origin; if (!o) return false;
  if (config.origin) return o === config.origin;
  try { return new URL(o).host === req.headers.host; } catch { return false; }
}
export const clientIp = (req: IncomingMessage) =>
  (config.trustProxy && String(req.headers['x-forwarded-for'] ?? '').split(',').pop()?.trim()) || req.socket.remoteAddress || '';

function readBody(req: IncomingMessage, max: number) {
  return new Promise<Buffer>((ok, no) => {
    const parts: Buffer[] = []; let n = 0;
    req.on('data', d => { n += d.length; if (n > max) { no(new Err('file_big', 413)); req.pause(); } else parts.push(d); });
    req.on('end', () => ok(Buffer.concat(parts))); req.on('error', no);
  });
}
export async function handleApi(req: IncomingMessage, res: ServerResponse, url: URL) {
  const send = (status: number, data: any) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(JSON.stringify(data ?? { ok: true })); };
  try {
    const hits = routes.filter(r => r.m === req.method && r.re.test(url.pathname)), r = hits[0];
    if (!r) throw new Err('not_found', 404);
    const ip = clientIp(req); limit('ip:' + ip, 600, 60);
    if (req.method !== 'GET' && !url.pathname.startsWith('/api/webhooks/') && !sameOrigin(req)) throw new Err('forbidden', 403);
    const user = await whoIs(req.headers);
    if (r.need !== 'any' && !user) throw new Err('sign_in', 401);
    if (r.need !== 'any' && r.need !== 'login') {
      if (user.role !== r.need) throw new Err('forbidden', 403);
      if (user.status !== 'active') throw new Err('not_active', 403);
    }
    let raw: Buffer = Buffer.alloc(0), body: any = {};
    if (req.method !== 'GET') {
      const isJson = (req.headers['content-type'] ?? '').includes('json');
      raw = await readBody(req, url.pathname === '/api/files' ? 12e6 : 64e3);
      if (isJson && raw.length) { try { body = JSON.parse(raw.toString()); } catch { throw new Err('bad_input'); } }
    }
    if (r.schema) { const p = r.schema.safeParse(body); if (!p.success) throw new Err('bad_input'); body = p.data; }
    const out = await r.fn({ user, body, raw, params: r.re.exec(url.pathname)!.slice(1), query: url.searchParams, ip, headers: req.headers, res });
    if (!res.headersSent) send(200, out);
  } catch (e: any) {
    if (e instanceof Err) return send(e.status, { error: e.code });
    if (e?.code === '23505') return send(409, { error: 'request_gone' });
    console.error('[api]', req.method, url.pathname, e);
    send(500, { error: 'server' });
  }
}
