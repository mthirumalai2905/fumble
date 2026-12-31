'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Face, Portrait, wearsYellow } from '@/components/Portrait';
import { Icon } from '@/components/ui';
import { useApp } from '@/lib/client';
import { hostPay, PRODUCTS } from '@/shared/pricing';
import { ASKS, TALKS, type Line } from '@/shared/web';

/** Counts 0..n while on screen, then starts again. Shows everything at once for people who asked for less motion. */
export function useTicker(n: number, wait: (i: number) => number, key: unknown, loop = true) {
  const ref = useRef<HTMLDivElement>(null), [i, set] = useState(0), [seen, setSeen] = useState(false), still = useRef(false);
  useEffect(() => { still.current = matchMedia('(prefers-reduced-motion: reduce)').matches; const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.2 }); o.observe(ref.current!); return () => o.disconnect(); }, []);
  useEffect(() => { set(still.current ? n : 0); }, [key, n]);
  useEffect(() => { if (!seen || still.current || (i >= n && !loop)) return; const h = setTimeout(() => set(i >= n ? 0 : i + 1), i >= n ? 5000 : wait(i)); return () => clearTimeout(h); }, [i, seen, n, key]);
  return [ref, i] as const;
}
/** Chat bubbles that arrive one by one, with a typing sign before each of hers. */
export function Bubbles({ lines, label, name }: { lines: Line[]; label?: string; name?: string }) {
  const { t, lang } = useApp(), [ref, i] = useTicker(lines.length, k => k === 0 ? 500 : lines[k][0] === 'her' ? 1900 : lines[k][0] === 'me' ? 1500 : 1100, lines);
  return <div className="talk" ref={ref} role="group" aria-label={label ?? t('w_example')}><p className="talk-l">{label ?? t('w_example')}</p>
    <div className="talk-in" lang={lang}>{lines.slice(0, i).map(([w, s], k) => w === 'her' || w === 'me' ? <p key={k} className={'b ' + w}>{s}</p>
      : w === 'rose' ? <p key={k} className="b-n"><Icon n="rose" size={20} />{t('k_rose')}</p> : w === 'warn' ? <p key={k} className="b-n warn"><Icon n="shield" size={22} />{t(s)}</p>
      : s === 'yes' ? <p key={k} className="b-n yes"><Icon n="check" size={20} />{t('saidYes', { n: name })}</p> : <p key={k} className="b-n"><Icon n="wallet" size={20} />{t('w_heldN', { n: PRODUCTS.standard.tokens })}</p>)}
      {i < lines.length && lines[i][0] === 'her' && <p className="b her dots" aria-hidden="true"><i /><i /><i /></p>}</div></div>;
}
/** One woman on the left, something happening on the right. Each page passes its own right side. */
export function Duet({ host, name, tone = 'y', flip, children }: { host: number; name?: string; tone?: 'y' | 'c'; flip?: boolean; children: ReactNode }) {
  return <div className={`duet ${wearsYellow('demo-host-' + host) ? 'c' : tone}${flip ? ' flip' : ''}`}><div className="girl"><Portrait key={host} id={'demo-host-' + host} bare />{name && <b>{name}</b>}</div><div className="duet-r">{children}</div></div>;
}
/** Home: choose who to listen to. */
export function ListenIn() {
  const { t, lang } = useApp(), [n, set] = useState(0), all = TALKS[lang], k = all[n];
  return <><div className="who" role="group" aria-label={t('w_example')}>{all.map((x, i) => <button key={x.name} aria-pressed={i === n} onClick={() => set(i)}><Face id={'demo-host-' + x.host} /><span><b>{x.name}</b>{t('t_' + x.tag)}</span></button>)}</div>
    <Duet host={k.host} name={k.name}><Bubbles key={lang + n} lines={k.lines} /></Duet></>;
}
/** For women: requests drop in with the pay on each. */
export function Incoming() {
  const { t, lang } = useApp(), list = ASKS[lang], [ref, i] = useTicker(list.length + 1, k => k === 0 ? 500 : 1500, list);
  return <div className="talk" ref={ref} role="group" aria-label={t('w_exReq')}><p className="talk-l">{t('w_exReq')}</p><div className="talk-in">{list.slice(0, i).map(([n, k, s], j) => <div key={n} className={'ask-c' + (i > list.length && j === 0 ? ' on' : '')}><div><b>{n}</b><span>{t('k_' + k)}, {t('d_standard', { m: PRODUCTS[k].minutes })}</span></div><strong>₹{hostPay(PRODUCTS[k].tokens)}</strong><p>{s}</p>{i > list.length && j === 0 && <em><Icon n="check" size={18} />{t('accept')}</em>}</div>)}</div></div>;
}
/** Pricing: the same 50 tokens, three endings. The sums follow chargeFor() in server/domain.ts. */
export function Receipt() {
  const { t } = useApp(), [n, set] = useState(0), p = PRODUCTS.standard, paid = [p.tokens, 0, Math.ceil(p.tokens * 6 / p.minutes)][n];
  return <><div className="chips ends" role="group" aria-label={t('w_prH')}>{[1, 2, 3].map(i => <button key={i} className="chip" aria-pressed={n === i - 1} onClick={() => set(i - 1)}>{t('w_r' + i)}</button>)}</div>
    <Duet host={[22, 11, 10][n]} tone="y"><p key={n} className="b her say">{t('w_rs' + (n + 1))}</p>
      <div className="slip" key={'r' + n} aria-live="polite"><h2>{t('w_receipt')}</h2><dl><div><dt>{t('w_held')}</dt><dd>₹{p.tokens}</dd></div><div><dt>{t('w_paid')}</dt><dd>₹{paid}</dd></div><div className="tot"><dt>{t('w_back')}</dt><dd>₹{p.tokens - paid}</dd></div></dl></div></Duet></>;
}
/** Questions: ask in the chat, Fumble answers. */
export function AskUs({ items }: { items: (readonly [string, string])[] }) {
  const { t } = useApp(), [log, set] = useState<number[]>([]), [typing, setTyping] = useState(false), box = useRef<HTMLDivElement>(null);
  const ask = (i: number) => { set(l => [...l, i]); setTyping(true); setTimeout(() => setTyping(false), 700); };
  useEffect(() => { const b = box.current!; b.scrollTo({ top: b.scrollHeight, behavior: 'smooth' }); }, [log, typing]);
  return <Duet host={6} tone="c"><div className="talk qa"><div className="talk-in" ref={box} role="log" tabIndex={0} aria-label={t('faqT')}><p className="b her">{t('w_qHi')}</p>{log.map((i, k) => <div key={k} className="pair"><p className="b me">{t(items[i][0])}</p>{typing && k === log.length - 1 ? <p className="b her dots" aria-hidden="true"><i /><i /><i /></p> : <p className="b her">{t(items[i][1])}</p>}</div>)}</div>
    <div className="chips">{items.map(([q], i) => !log.includes(i) && <button key={q} className="chip" disabled={typing} onClick={() => ask(i)}>{t(q)}</button>)}</div></div></Duet>;
}
export function Perks({ list, icons }: { list: string; icons: string[] }) {
  const { t } = useApp();
  return <ul className={'perks ' + list}>{icons.map((n, i) => <li key={i}><Icon n={n} size={30} /><h3>{t(`w_${list}${i + 1}`)}</h3><p>{t(`w_${list}${i + 1}b`)}</p></li>)}</ul>;
}
