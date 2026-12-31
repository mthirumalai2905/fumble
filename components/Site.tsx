'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Face } from '@/components/Portrait';
import { Icon } from '@/components/ui';
import { useApp } from '@/lib/client';
import { homeOf } from '@/lib/home';
import { PRODUCTS } from '@/shared/pricing';

export const KINDS = ['standard', 'priority', 'voice'] as const;
/** "Start talking", or "Open app" for someone already signed in. */
export function StartBtn({ host }: { host?: boolean }) {
  const { t, me } = useApp(), user = !!me?.user;
  return <Link className="btn main" href={host && !user ? '/start?as=host' : homeOf(me)}>{t(user ? 'openApp' : host ? 'beHost' : 'start')}</Link>;
}
export const Head = ({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) => <section className="page-h"><h1>{title}</h1>{sub && <p>{sub}</p>}{children}</section>;
/** Closing block. Each page has its own line and its own women. */
export const Finale = ({ line = 'endT', who = [6, 13, 20], host }: { line?: string; who?: number[]; host?: boolean }) => { const { t } = useApp(); return <section className="finale"><div className="trio" aria-hidden="true">{who.map(i => <Face key={i} id={'demo-host-' + i} />)}</div><h2>{t(line)}</h2><StartBtn host={host} /></section>; };
export function Plans() {
  const { t } = useApp();
  return <ul className="plans">{KINDS.map(k => <li key={k}><h3>{t('k_' + k)}</h3><strong>₹{PRODUCTS[k].tokens}</strong><p>{t('d_' + k, { m: PRODUCTS[k].minutes })}</p></li>)}</ul>;
}
/** What is charged for each way a request can end. Matches the charging rule in server/domain.ts. */
export function Outcomes() {
  const { t } = useApp();
  return <section className="lp-sec split"><h2>{t('ocT')}</h2><dl className="outs">{[['oc1', '₹0'], ['oc2', '₹0'], ['oc3', '₹0'], ['oc4', t('oc4b')], ['oc5', t('oc5b')]].map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd className={v === '₹0' ? 'zero' : ''}>{v}</dd></div>)}</dl></section>;
}
export function Faq({ items, name = 'faq', first = true }: { items: (readonly [string, string])[]; name?: string; first?: boolean }) {
  const { t } = useApp();
  return <div className="faq">{items.map(([q, a], i) => <details key={q} name={name} open={first && !i}><summary>{t(q)}<Icon n="plus" /></summary><p>{t(a)}</p></details>)}</div>;
}
