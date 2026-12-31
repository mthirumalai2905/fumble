import type { WebSocket } from 'ws';

type Event = { t: string; [k: string]: any };
const conns = new Map<string, Set<WebSocket>>();
const lastSeen = new Map<string, number>();
const virtual = new Map<string, (e: Event) => void>();
const boot = Date.now();

/** Live connections in this process. Run one app process, or put Redis pub/sub behind this module before scaling out. */
export const hub = {
  add(u: string, ws: WebSocket) {
    if (!conns.has(u)) conns.set(u, new Set());
    conns.get(u)!.add(ws); lastSeen.set(u, Date.now());
  },
  remove(u: string, ws: WebSocket) {
    const s = conns.get(u); s?.delete(ws); if (s && !s.size) conns.delete(u);
    lastSeen.set(u, Date.now());
  },
  send(u: string, e: Event) {
    virtual.get(u)?.(e);
    const s = conns.get(u); if (!s) return;
    const m = JSON.stringify(e); s.forEach(w => w.readyState === 1 && w.send(m));
  },
  broadcast(e: Event) { const m = JSON.stringify(e); conns.forEach(s => s.forEach(w => w.readyState === 1 && w.send(m))); },
  connected: (u: string) => virtual.has(u) || conns.has(u),
  /** Short drops on a mobile network do not count as leaving. */
  online: (u: string, graceMs = 45_000) => virtual.has(u) || conns.has(u) || Date.now() - (lastSeen.get(u) ?? 0) < graceMs,
  goneFor: (u: string) => hub.connected(u) ? 0 : Date.now() - (lastSeen.get(u) ?? boot),
  kick(u: string) { conns.get(u)?.forEach(w => w.close(4001, 'signed out')); },
  setVirtual(u: string, fn: (e: Event) => void) { virtual.set(u, fn); },
};
