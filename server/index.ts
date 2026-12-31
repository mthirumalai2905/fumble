import { createServer } from 'node:http';
import next from 'next';
import { WebSocketServer } from 'ws';
import { config, live, masterKey } from './config.ts';
import { db, initDb } from './db.ts';
import * as D from './domain.ts';
import { handleApi, sameOrigin, whoIs } from './http.ts';
import { hub } from './hub.ts';
import { assertReady } from './providers.ts';
import { setupStaging } from './staging.ts';
import './api.ts';
import './admin.ts';

const dev = process.argv.includes('--dev');
(process.env as any).NODE_ENV = dev ? 'development' : 'production';
try { assertReady(); masterKey(); } catch (e: any) { console.error(e.message); process.exit(1); }
await initDb(); await setupStaging();

const app = next({ dev, hostname: 'localhost', port: config.port });
const page = app.getRequestHandler();
await app.prepare();
const nextUpgrade = app.getUpgradeHandler();

const server = createServer((req, res) => {
  const url = new URL(req.url!, 'http://x');
  res.setHeader('referrer-policy', 'same-origin'); res.setHeader('x-frame-options', 'DENY');
  res.setHeader('permissions-policy', 'camera=(self), microphone=(self), geolocation=()');
  if (live) res.setHeader('strict-transport-security', 'max-age=31536000');
  if (url.pathname.startsWith('/api/')) return void handleApi(req, res, url);
  void page(req, res);
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 32_000 });
server.on('upgrade', async (req, sock, head) => {
  if (new URL(req.url!, 'http://x').pathname !== '/ws') return void nextUpgrade(req, sock, head);
  try {
    const u = sameOrigin(req) ? await whoIs(req.headers) : null;
    if (!u) { sock.end('HTTP/1.1 401 Unauthorized\r\n\r\n'); return; }
    wss.handleUpgrade(req, sock, head, ws => {
      hub.add(u.id, ws); let alive = true, n = 0;
      const beat = setInterval(() => { if (!alive) return ws.terminate(); alive = false; n = 0; ws.ping(); }, 20_000);
      ws.on('pong', () => { alive = true; });
      ws.on('message', async raw => {
        alive = true; if (++n > 400) return;
        try {
          const m = JSON.parse(raw.toString());
          if (m.t === 'join') await D.join(u.id, String(m.sid));
          if (m.t === 'typing' || m.t === 'signal') {
            const s = await D.party(db, String(m.sid), u.id); if (s.status === 'ended') return;
            hub.send(s.user_id === u.id ? s.host_id : s.user_id, m.t === 'typing' ? { t: 'typing', sid: s.id } : { t: 'signal', sid: s.id, d: m.d });
          }
        } catch { /* bad frames are ignored */ }
      });
      ws.on('close', () => { clearInterval(beat); hub.remove(u.id, ws); });
      ws.on('error', () => ws.terminate());
    });
  } catch { sock.destroy(); }
});

const clock = setInterval(D.tick, 1000);
server.listen(config.port, () => console.log(`${config.name} (${config.mode}) on http://localhost:${config.port}`));
const stop = async () => { clearInterval(clock); server.close(); await db.close().catch(() => {}); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
