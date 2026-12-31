'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp } from '@/lib/client';
import type { Lang } from '@/shared/i18n';

const I: Record<string, string> = {
  find: 'M12 3l2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6z', chat: 'M4 5h16v11H9l-5 4z', wallet: 'M3 7h18v12H3zM3 7l12-4v4M16 13h2', me: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-5 4-7 8-7s7 2 8 7', bell: 'M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4', rupee: 'M7 4h11M7 9h11M7 4c8 0 8 9 0 9l8 7',
  up: 'M6 15l6-6 6 6', moon: 'M20 14.500A8.500 8.500 0 119.500 4a7 7 0 0010.500 10.500z', x: 'M5 5l14 14M19 5L5 19', heart: 'M12 20S4 15 4 9a4 4 0 018-1 4 4 0 018 1c0 6-8 11-8 11z', check: 'M4 12l5 6L20 6', mic: 'M12 15a3 3 0 003-3V6a3 3 0 00-6 0v6a3 3 0 003 3zM6 11a6 6 0 0012 0M12 17v4', micoff: 'M12 15a3 3 0 003-3V6a3 3 0 00-6 0v6a3 3 0 003 3zM6 11a6 6 0 0012 0M12 17v4M4 4l16 16', send: 'M4 12l16-8-5 16-4-6z', more: 'M12 5v.01M12 12v.01M12 19v.01', back: 'M15 5l-7 7 7 7', plus: 'M12 5v14M5 12h14', flag: 'M6 21V4h12l-3 4 3 4H6', phone: 'M5 4h4l2 5-3 2c1 3 3 5 5 6l2-3 5 2v4C11 21 4 13 5 4z', shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', rose: 'M12 12c-4 0-6-2-6-5 2 0 3 .5 3.500 1C9.500 5 11 3.500 12 3c1 .5 2.500 2 2.500 5 .5-.5 1.500-1 3.500-1 0 3-2 5-6 5zM12 12v9M12 18c2 0 4-1 4-3-2 0-4 1-4 3z',
};
export const Icon = ({ n, size = 22 }: { n: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={I[n]} /></svg>;

/** Button that blocks double taps while its action runs. */
export function Btn({ children, onClick, kind = 'main', disabled, className = '', label, type = 'button' }: { children: ReactNode; onClick?: () => any; kind?: 'main' | 'soft' | 'ghost' | 'danger' | 'icon'; disabled?: boolean; className?: string; label?: string; type?: 'button' | 'submit' }) {
  const [busy, set] = useState(false), { fail } = useApp(), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  return <button type={type} className={`btn ${kind} ${className}`} disabled={disabled || busy} aria-busy={busy} aria-label={label} title={label} onClick={onClick && (async () => { set(true); try { await onClick(); } catch (e) { fail(e); } finally { if (alive.current) set(false); } })}>{children}</button>;
}
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const r = useRef<HTMLDialogElement>(null), { t } = useApp();
  useEffect(() => { const d = r.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return <dialog ref={r} className="sheet" onClose={onClose} onClick={e => { if (e.target === r.current) onClose(); }} aria-label={title}>
    {open && <div className="sheet-in"><header><h2>{title}</h2><button className="btn icon" onClick={onClose} aria-label={t('close')}><Icon n="x" /></button></header>{children}</div>}</dialog>;
}
export function Chips<T extends string>({ all, value, onChange, prefix, max, one, label }: { all: readonly T[]; value: T[]; onChange: (v: T[]) => void; prefix: string; max?: number; one?: boolean; label: string }) {
  const { t } = useApp();
  return <div className="chips" role="group" aria-label={label}>{all.map(x => { const on = value.includes(x); return <button type="button" key={x} className="chip" aria-pressed={on} disabled={!on && !one && !!max && value.length >= max} onClick={() => onChange(one ? [x] : on ? value.filter(y => y !== x) : [...value, x])}>{t(prefix + x)}</button>; })}</div>;
}
export function LangPick() {
  const { lang, setLang, me } = useApp();
  return <div className="lang" role="group" aria-label="Language">{([['hi', 'हिन्दी'], ['ta', 'தமிழ்'], ['en', 'English']] as [Lang, string][]).map(([l, n]) => <button key={l} lang={l} aria-pressed={lang === l} onClick={() => { setLang(l); if (me?.user) fetch('/api/me/lang', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lang: l }) }); }}>{n}</button>)}</div>;
}
export const Mark = () => <span className="mark" role="img" aria-label="Fumble"><svg viewBox="0 0 44 36" width="38" height="31" aria-hidden="true"><path d="M4 14C4 7 9 3 16 3h4c7 0 12 4 12 11s-5 11-12 11h-6l-7 5 1-7c-3-2-4-5-4-9z" fill="#ffc81e" /><path d="M41 20c0-5-3-8-7-9 1 9-5 16-14 17 2 3 5 4 9 4h3l6 3-1-5c3-2 4-5 4-10z" fill="currentColor" /></svg><b>Fumble</b></span>;
export function useNow(ms = 1000, skew = 0) { const [n, s] = useState(() => Date.now()); useEffect(() => { const i = setInterval(() => s(Date.now()), ms); return () => clearInterval(i); }, [ms]); return n + skew; }
export const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const when = (d: any, lang: Lang) => new Date(d).toLocaleString(lang + '-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const dayOf = (d: any, lang: Lang) => new Date(d).toLocaleDateString(lang + '-IN', { weekday: 'long', day: 'numeric', month: 'short' });
export const hour = (h: number) => h % 24 === 0 ? '12 am' : h === 12 ? '12 pm' : h > 12 ? `${h - 12} pm` : `${h} am`;
const EMPTY: Record<string, string> = { rest: 'moon', door: 'moon', end: 'find', chats: 'chat', review: 'shield', pause: 'moon', quiet: 'bell', wait: 'heart', under: 'shield', frozen: 'shield', removed: 'shield', lost: 'find' };
export const Empty = ({ seed, title, body, children }: { seed: string; title: string; body?: string; children?: ReactNode }) => <div className="empty"><div className="empty-k"><Icon n={EMPTY[seed] ?? 'find'} size={34} /></div><h2>{title}</h2>{body && <p>{body}</p>}{children}</div>;
export const Loading = () => <div className="loading" role="status" aria-label="Loading"><i /><i /><i /></div>;
