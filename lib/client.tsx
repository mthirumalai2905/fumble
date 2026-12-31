'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { tr, type Key, type Lang } from '@/shared/i18n';

export class ApiError extends Error { constructor(public code: string) { super(code); } }
export async function api<T = any>(path: string, body?: any, method?: string): Promise<T> {
  let r: Response;
  try {
    const isBlob = body instanceof Blob;
    r = await fetch('/api' + path, { method: method ?? (body !== undefined ? 'POST' : 'GET'), headers: body !== undefined && !isBlob ? { 'content-type': 'application/json' } : {}, body: body === undefined ? undefined : isBlob ? body : JSON.stringify(body) });
  } catch { throw new ApiError('network'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(j.error ?? 'server');
  return j;
}
export const uid = () => crypto.randomUUID();

type Ev = { t: string; [k: string]: any };
type App = { me: any; refresh: () => Promise<void>; lang: Lang; setLang: (l: Lang) => void; t: (k: Key | (string & {}), v?: Record<string, any>) => string; toast: (s: string, bad?: boolean) => void; fail: (e: unknown) => void; on: (fn: (e: Ev) => void) => () => void; send: (e: Ev) => void; up: boolean; count: number | null; config: any };
const C = createContext<App>(null!);
export const useApp = () => useContext(C);
/** Runs `fn` for each live event. */
export function useLive(fn: (e: Ev) => void) { const { on } = useApp(), r = useRef(fn); r.current = fn; useEffect(() => on(e => r.current(e)), [on]); }
/** Loads data and keeps it fresh on the named events and after a reconnect. */
export function useData<T = any>(path: string | null, events: string[] = []) {
  const { fail } = useApp(); const [data, set] = useState<T | null>(null), n = useRef(0);
  const load = useCallback(async () => { if (!path) return; const k = ++n.current; try { const d = await api<T>(path); if (k === n.current) set(d); } catch (e) { fail(e); } }, [path, fail]);
  useEffect(() => { load(); }, [load]);
  useLive(e => { if (e.t === 'up' || events.includes(e.t)) load(); });
  return [data, load, set] as const;
}
export function chime() {
  try { const a = new AudioContext(), g = a.createGain(); g.connect(a.destination); [660, 880].forEach((f, i) => { const o = a.createOscillator(); o.frequency.value = f; o.connect(g); o.start(a.currentTime + i * 0.16); o.stop(a.currentTime + i * 0.16 + 0.15); }); g.gain.setValueAtTime(0.12, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.5); setTimeout(() => a.close(), 800); navigator.vibrate?.([120, 60, 120]); } catch { /* sound is optional */ }
}
export function notify(title: string) { if (document.hidden && 'Notification' in window && Notification.permission === 'granted') { try { new Notification(title, { icon: '/icon.svg' }); } catch { /* not supported here */ } } }

export function Provider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<any>(undefined), [lang, setL] = useState<Lang>('hi'), [toasts, setToasts] = useState<{ id: number; s: string; bad?: boolean }[]>([]), [up, setUp] = useState(true), [count, setCount] = useState<number | null>(null), [config, setConfig] = useState<any>(null);
  const subs = useRef(new Set<(e: Ev) => void>()), ws = useRef<WebSocket | null>(null), langRef = useRef(lang); langRef.current = lang;
  const t = useCallback((k: any, v?: any) => tr(lang, k, v), [lang]);
  const toast = useCallback((s: string, bad?: boolean) => { const id = Date.now() + Math.random(); setToasts(x => [...x.slice(-2), { id, s, bad }]); setTimeout(() => setToasts(x => x.filter(y => y.id !== id)), 5000); }, []);
  const fail = useCallback((e: unknown) => toast(tr(langRef.current, 'e_' + (e instanceof ApiError ? e.code : 'server')), true), [toast]);
  const setLang = useCallback((l: Lang) => { setL(l); document.documentElement.lang = l; try { localStorage.setItem('lang', l); } catch { /* private mode */ } }, []);
  const refresh = useCallback(async () => { try { setMe(await api('/me')); } catch (e) { setMe((m: any) => m ?? { user: null }); fail(e); } }, [fail]);
  const on = useCallback((fn: (e: Ev) => void) => { subs.current.add(fn); return () => { subs.current.delete(fn); }; }, []);
  const send = useCallback((e: Ev) => { if (ws.current?.readyState === 1) ws.current.send(JSON.stringify(e)); }, []);

  useEffect(() => {
    let l = ''; try { l = localStorage.getItem('lang') ?? ''; } catch { /* private mode */ }
    const nav = navigator.language.slice(0, 2); setLang((['en', 'hi', 'ta'].includes(l) ? l : nav === 'ta' ? 'ta' : nav === 'hi' ? 'hi' : 'en') as Lang);
    refresh(); api('/config').then(c => { setConfig(c); setCount(c.online); }).catch(() => {});
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, [refresh, setLang]);

  const userId = me?.user?.id;
  useEffect(() => {
    if (!userId) return;
    let dead = false, tries = 0, timer: any;
    const connect = () => {
      const s = ws.current = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
      s.onopen = () => { setUp(true); if (tries) { refresh(); } tries = 0; subs.current.forEach(f => f({ t: 'up' })); };
      s.onmessage = m => { const e = JSON.parse(m.data); if (e.t === 'count') setCount(e.n); subs.current.forEach(f => f(e)); };
      s.onclose = () => { if (dead) return; if (++tries > 1) setUp(false); timer = setTimeout(connect, Math.min(8000, 500 * 2 ** tries)); };
    };
    connect();
    const wake = () => { if (!document.hidden && ws.current && ws.current.readyState > 1) { clearTimeout(timer); connect(); } };
    document.addEventListener('visibilitychange', wake);
    return () => { dead = true; clearTimeout(timer); ws.current?.close(); document.removeEventListener('visibilitychange', wake); };
  }, [userId, refresh]);

  useEffect(() => on(e => {
    if (['balance', 'me', 'session', 'request_closed'].includes(e.t)) refresh();
    if (e.t === 'me' && e.warn) toast(tr(langRef.current, 'warned'), true);
    if (e.t === 'accepted') { chime(); notify('Fumble'); router.push('/chat/' + e.sessionId + '?yes'); }
    if (e.t === 'request_closed' && e.status !== 'cancelled') toast(tr(langRef.current, 'tokensBack'));
    if (e.t === 'fav_online') { const s = tr(langRef.current, 'favOn', { n: e.alias }); toast(s); notify(s); }
    if (e.t === 'request') { chime(); notify(tr(langRef.current, 'n_home')); }
  }), [on, refresh, toast, router]);

  const v = useMemo(() => ({ me, refresh, lang, setLang, t, toast, fail, on, send, up, count, config }), [me, refresh, lang, setLang, t, toast, fail, on, send, up, count, config]);
  return <C.Provider value={v}>{children}
    <div className="toasts" role="status" aria-live="polite">{toasts.map(x => <div key={x.id} className={x.bad ? 'toast bad' : 'toast'}>{x.s}</div>)}</div></C.Provider>;
}
