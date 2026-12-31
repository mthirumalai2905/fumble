'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import './site.css';
import { Icon, LangPick, Mark } from '@/components/ui';
import { StartBtn } from '@/components/Site';
import { useApp } from '@/lib/client';

const NAV = [['/how-it-works', 'navSee'], ['/pricing', 'navPrice'], ['/safety', 'navSafe'], ['/for-women', 'navHost'], ['/questions', 'faqT']] as const;
/** Header and footer shared by every public page. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  const { t } = useApp(), path = usePathname(), [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { if (!open) return; const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [open]);
  const links = NAV.map(([h, k]) => <Link key={h} href={h} aria-current={path === h ? 'page' : undefined}>{t(k)}</Link>);
  return <div className="lp">
    <header className={open ? 'lp-nav open' : 'lp-nav'}><Link href="/" aria-label={t('navHome')}><Mark /></Link><nav className="wide">{links}</nav><LangPick /><StartBtn />
      <button className="burger" aria-expanded={open} aria-controls="site-menu" aria-label={t(open ? 'close' : 'menu')} onClick={() => setOpen(!open)}>{open ? <Icon n="x" size={24} /> : <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16" /></svg>}</button>
      {open && <div className="drop" id="site-menu" onClick={e => { if ((e.target as Element).closest("a")) setOpen(false); }}><nav>{links}</nav><LangPick /><StartBtn /></div>}</header>
    <main key={path}>{children}</main>
    <footer className="lp-foot"><div><Mark /><ul>{[1, 3, 4].map(i => <li key={i}>{t('r' + i)}</li>)}</ul></div><nav>{links}</nav><nav>{(['terms', 'privacy', 'refunds', 'complain'] as const).map(k => <Link key={k} href={'/legal/' + k}>{t(k)}</Link>)}</nav></footer></div>;
}
